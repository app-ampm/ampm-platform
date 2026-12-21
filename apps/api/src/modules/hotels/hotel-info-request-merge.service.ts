import { Injectable } from "@nestjs/common";
import {
  AppError,
  errors,
  fillOurs,
  hotelMergeSummary,
  type HotelMergeRequest,
  type HotelMergeSeen,
  type HotelMergeSummary,
  type HotelReviewDraft,
  type MergePlan,
} from "@ampm/core";
import { can, canTransition } from "@ampm/policy";

import type { Prisma } from "../../generated/prisma/client.js";
import { type Principal, staffId, toPolicyPrincipal } from "../../policy/principal.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import { readsFullInfoRequests } from "./hotel-audience.js";
import { HotelInfoRequestJournal, staffActor } from "./hotel-info-request-journal.js";
import { HotelInfoRequestMergeNotices } from "./hotel-info-request-merge.notices.js";
import {
  HotelInfoRequestMergePlanner,
  type LoadedPlan,
} from "./hotel-info-request-merge-planner.js";
import { NOT_IN_REVIEW } from "./hotel-info-request-merge-review.service.js";
import { HotelInfoRequestMergeRepository } from "./hotel-info-request-merge.repository.js";
import {
  HotelInfoRequestMergeWriter,
  type MergeApplied,
} from "./hotel-info-request-merge.writer.js";
import { NO_SUCH_REQUEST } from "./hotel-info-request-reader.js";
import { SUBMISSION_FORBIDDEN } from "./hotel-info-request-submission.service.js";
import { HotelInfoRequestsRepository, type RequestRow } from "./hotel-info-requests.repository.js";
import { requiredMergeKeys } from "./hotel-info-request-merge.grants.js";

/** The merge's transaction may run this long (plan §6.2). */
export const MERGE_TIMEOUT_MS = 30_000;
const DAY_MS = 86_400_000;
const STALE = "The catalogue changed since the review: reload it and decide these again";
const PLAN_MOVED = "The review changed since you previewed it: reload it and check it again";
const BLOCKED = "The review is not ready to apply";
const MERGED_OTHERWISE = "This request was already merged with another plan";

/** The rows whose seen tokens a merge compares, and what a changed one is called. */
const STALE_ROWS = [
  ["contacts", "This contact changed"],
  ["rooms", "This room changed"],
  ["venues", "This venue changed"],
] as const;

/** The entries a staff edit changed since the review read them (plan §4.6 Apply 3), for the 409. */
function staleEntries(
  seen: HotelMergeSeen,
  now: HotelMergeSeen,
): { path: string; message: string }[] {
  const entries: { path: string; message: string }[] = [];
  if (seen.hotel !== now.hotel)
    entries.push({ path: "hotel", message: "The hotel's details changed" });
  for (const [kind, message] of STALE_ROWS) {
    const before = new Map(seen[kind].map((row) => [row.id, row.updatedAt]));
    const after = new Map(now[kind].map((row) => [row.id, row.updatedAt]));
    for (const id of new Set([...before.keys(), ...after.keys()])) {
      if (before.get(id) !== after.get(id)) entries.push({ path: `${kind}.${id}`, message });
    }
  }
  return entries;
}

/** Refuses a plan that no longer holds: a staff edit since, another plan, or what still blocks Apply. */
function requireCurrent(plan: MergePlan, body: HotelMergeRequest): void {
  const stale = staleEntries(body.seen, plan.seen);
  if (stale.length > 0) throw new AppError("conflict", STALE, stale);
  if (plan.planHash !== body.planHash) throw errors.conflict(PLAN_MOVED);
  if (plan.blockers.length > 0) {
    const details = plan.blockers.map((blocker) => ({
      path: blocker.itemKey ?? blocker.code,
      message: blocker.message,
    }));
    throw new AppError("conflict", BLOCKED, details);
  }
}

/** The rooms, venues and photos a merge wrote (D-200). */
function rowCounts(applied: MergeApplied) {
  const { rows, photos } = applied.writes;
  const count = (kind: "room" | "venue", decision: "create" | "take") =>
    rows.filter((write) => write.kind === kind && write.decision === decision).length;
  return {
    roomsCreated: count("room", "create"),
    roomsUpdated: count("room", "take"),
    venuesCreated: count("venue", "create"),
    venuesUpdated: count("venue", "take"),
    photosAdopted: photos.filter((photo) => photo.isAdopted).length,
    photosShown: applied.photosShown,
  };
}

/** The summary a merge stores and answers. */
function summaryOf(
  row: RequestRow,
  loaded: LoadedPlan,
  applied: MergeApplied,
  at: Date,
): HotelMergeSummary {
  const { writes } = applied;
  return {
    requestId: row.id,
    hotelId: applied.hotelId,
    isNewHotel: applied.isNewHotel,
    revision: loaded.input.revision,
    planHash: loaded.plan.planHash,
    mergedAt: at.toISOString(),
    fields: writes.fieldChanges
      .filter((change) => change.decision !== "keep")
      .map((change) => change.field),
    contactsCreated: writes.contacts.filter((write) => write.decision === "create").length,
    contactsUpdated: writes.contacts.filter((write) => write.decision === "take").length,
    documentsAdopted: writes.files.filter((file) => file.isAdopted).length,
    documentsDeclined: writes.files.filter((file) => !file.isAdopted).length,
    ...rowCounts(applied),
    verified: [...applied.verified],
    photoPermission: loaded.input.photoPermission,
    hasOverride: Boolean(loaded.input.draft.overrideReason),
  };
}

/** What a merge leaves on the request besides its summary: the status-only period, and the review kept. */
interface MergeKept {
  readonly statusOnlyUntil: Date;
  readonly reviewDraft: HotelReviewDraft;
}

/** The request's columns once merged: its hotel, the plan hash, the summary and what is kept. */
function mergedColumns(
  applied: MergeApplied,
  summary: HotelMergeSummary,
  kept: MergeKept,
  actorId: string,
): Prisma.HotelInfoRequestUncheckedUpdateManyInput {
  return {
    status: "merged",
    hotelId: applied.hotelId,
    mergedAt: new Date(summary.mergedAt),
    mergedBy: actorId,
    mergePlanHash: summary.planHash,
    mergeSummary: { ...summary, verified: [...summary.verified], fields: [...summary.fields] },
    reviewDraft: kept.reviewDraft,
    statusOnlyUntil: kept.statusOnlyUntil,
    updatedBy: actorId,
  };
}

/**
 * `POST /hotels-admin/info-requests/:id/merge` (D-198; plan §4.6 Apply, §7.2): applies the reviewed plan
 * in one transaction of at most 30 seconds. The hotel's row is locked before the request's, the plan is
 * made again from the catalogue as it now stands and must match the hash and the seen tokens the
 * reviewer previewed, nothing may still block Apply, and the caller must hold
 * `hotels.info_requests.approve` and every catalogue key the writes need, since custom roles are live.
 * Then it writes, records the change log, moves the request to merged with the plan hash, a summary and
 * the status-only period, and journals and audits it. A repeat of the same plan answers the stored
 * summary. The thank-you and the contact notices are sent after the commit, best-effort.
 */
@Injectable()
export class HotelInfoRequestMergeService {
  constructor(
    private readonly requests: HotelInfoRequestsRepository,
    private readonly merges: HotelInfoRequestMergeRepository,
    private readonly planner: HotelInfoRequestMergePlanner,
    private readonly writer: HotelInfoRequestMergeWriter,
    private readonly journal: HotelInfoRequestJournal,
    private readonly notices: HotelInfoRequestMergeNotices,
    private readonly config: ConfigService,
  ) {}

  async merge(
    id: string,
    body: HotelMergeRequest,
    principal: Principal,
  ): Promise<HotelMergeSummary> {
    const row = await this.requests.findById(id);
    if (row === null) throw errors.notFound(NO_SUCH_REQUEST);
    if (!readsFullInfoRequests(principal)) throw errors.forbidden(SUBMISSION_FORBIDDEN);
    if (row.status === "merged") return this.repeat(id, body);
    const { statusOnlyDays } = await this.config.getFresh("hotel_form.policy");
    const done = await this.requests.transaction(
      (tx) => this.mergeLocked(row, body, principal, statusOnlyDays, tx),
      { timeout: MERGE_TIMEOUT_MS },
    );
    await this.notices.send(done.row, done.loaded, done.applied);
    return done.summary;
  }

  private async mergeLocked(
    row: RequestRow,
    body: HotelMergeRequest,
    principal: Principal,
    statusOnlyDays: number,
    tx: Prisma.TransactionClient,
  ) {
    if (row.hotelId !== null) await this.requests.lockHotel(row.hotelId, tx);
    const current = await this.requests.lockById(row.id, tx);
    if (current === null) throw errors.notFound(NO_SUCH_REQUEST);
    if (current.status !== "in_review" || current.hotelId !== row.hotelId)
      throw errors.conflict(NOT_IN_REVIEW);
    if (!canTransition(toPolicyPrincipal(principal), "hotel_info_request", "in_review", "merged")) {
      throw errors.forbidden("You cannot merge this request");
    }
    const loaded = await this.planner.load(current, tx);
    requireCurrent(loaded.plan, body);
    this.requireKeys(principal, loaded);
    const actor = {
      actorId: staffId(principal),
      requestId: current.id,
      reference: current.reference,
    };
    const applied = await this.writer.apply(loaded, actor, tx);
    const at = new Date();
    const summary = summaryOf(current, loaded, applied, at);
    const kept = {
      statusOnlyUntil: new Date(at.getTime() + statusOnlyDays * DAY_MS),
      reviewDraft: await this.reviewAsMerged(current, applied, tx),
    };
    await this.markMerged(current, applied, summary, kept, principal, tx);
    return { row: current, loaded, applied, summary };
  }

  /**
   * The review to keep: its decisions, against the hotel as this merge leaves it. If the form is reopened
   * they still hold, except where staff have edited the hotel since (D-271).
   */
  private async reviewAsMerged(
    row: RequestRow,
    applied: MergeApplied,
    tx: Prisma.TransactionClient,
  ): Promise<HotelReviewDraft> {
    const { input, plan } = await this.planner.load({ ...row, hotelId: applied.hotelId }, tx);
    return fillOurs({ ...input.draft, ours: null }, plan.items);
  }

  /** The request moved to merged with its plan hash and summary, journaled and audited. */
  private async markMerged(
    row: RequestRow,
    applied: MergeApplied,
    summary: HotelMergeSummary,
    kept: MergeKept,
    principal: Principal,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const at = new Date(summary.mergedAt);
    const columns = mergedColumns(applied, summary, kept, staffId(principal));
    const written = await this.requests.updateIf(row.id, { statuses: ["in_review"] }, columns, tx);
    if (written !== 1) throw errors.conflict(NOT_IN_REVIEW);
    const detail = {
      hotelId: applied.hotelId,
      isNewHotel: applied.isNewHotel,
      fields: summary.fields.length,
    };
    await this.journal.event(
      { requestId: row.id, eventType: "merged", actor: staffActor(principal), at, detail },
      tx,
    );
    await this.journal.record(
      row.id,
      {
        action: "update",
        before: { status: "in_review" },
        after: { status: "merged", ...detail, verified: summary.verified },
      },
      tx,
    );
  }

  /** Every catalogue key the writes need, besides `hotels.info_requests.approve` on the route. */
  private requireKeys(principal: Principal, loaded: LoadedPlan): void {
    const caller = toPolicyPrincipal(principal);
    const missing = requiredMergeKeys({
      items: loaded.plan.items,
      isNewHotel: loaded.hotel === null,
      verifies: loaded.input.draft.verify.length > 0,
    }).filter((key) => !can(caller, key));
    if (missing.length > 0) throw errors.forbidden(`This merge needs ${missing.join(", ")}`);
  }

  /** A merged request: the same plan answers its stored summary; another is refused. */
  private async repeat(id: string, body: HotelMergeRequest): Promise<HotelMergeSummary> {
    const state = await this.merges.mergeState(id);
    const stored = hotelMergeSummary.safeParse(state?.mergeSummary);
    if (state?.mergePlanHash !== body.planHash || !stored.success)
      throw errors.conflict(MERGED_OTHERWISE);
    return stored.data;
  }
}
