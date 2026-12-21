import { Injectable } from "@nestjs/common";
import {
  errors,
  fillOurs,
  planMerge,
  type HotelChannelConfirmRequest,
  type HotelMergePreview,
  type HotelReviewDraft,
  type HotelReviewDraftRequest,
} from "@ampm/core";

import { type Principal, staffId } from "../../policy/principal.types.js";
import { MediaService } from "../media/media.service.js";
import { readsFullInfoRequests } from "./hotel-audience.js";
import { HotelInfoRequestJournal, staffActor } from "./hotel-info-request-journal.js";
import {
  HotelInfoRequestMergePlanner,
  type LoadedPlan,
} from "./hotel-info-request-merge-planner.js";
import { HotelInfoRequestMergeRepository } from "./hotel-info-request-merge.repository.js";
import { NO_SUCH_REQUEST } from "./hotel-info-request-reader.js";
import { SUBMISSION_FORBIDDEN } from "./hotel-info-request-submission.service.js";
import { HotelInfoRequestsRepository, type RequestRow } from "./hotel-info-requests.repository.js";

/** Only a request in review is merged, or has its review drafted. */
export const NOT_IN_REVIEW = "Claim this request for review first";
const DRAFT_MOVED = "The review changed meanwhile: reload it and decide again";
const VALUE_MOVED = "The hotel's value changed since you confirmed it: reload and confirm it again";

/** A preview as the API answers it, with the photos' thumbnail links beside the plan. */
function toPreview(
  row: RequestRow,
  loaded: LoadedPlan,
  thumbnails: Readonly<Record<string, string>>,
): HotelMergePreview {
  const { input, plan, state } = loaded;
  return {
    requestId: row.id,
    revision: input.revision,
    reviewVersion: state.reviewVersion,
    photoPermission: input.photoPermission,
    hotelId: loaded.hotel?.id ?? null,
    hotelStatus: loaded.hotel?.status ?? null,
    items: [...plan.items],
    warnings: [...plan.warnings],
    blockers: [...plan.blockers],
    draft: input.draft,
    seen: plan.seen,
    rows: plan.rows,
    thumbnails,
    planHash: plan.planHash,
    canMerge: plan.blockers.length === 0,
  };
}

/**
 * The review's side of the merge (D-198; plan §4.6, §7.2): merge-preview, the stored review draft (each
 * decision bound to the value it was made on), and the out-of-band confirmation of a contact channel.
 * The submission is RESTRICTED-CONTACT, so each needs the full view (else 403), and the request must be
 * in review (else 409). The draft is written over the version it was read at; a confirmation binds to
 * the revision and the hash of the value confirmed.
 */
@Injectable()
export class HotelInfoRequestMergeReviewService {
  constructor(
    private readonly requests: HotelInfoRequestsRepository,
    private readonly merges: HotelInfoRequestMergeRepository,
    private readonly planner: HotelInfoRequestMergePlanner,
    private readonly journal: HotelInfoRequestJournal,
    private readonly media: MediaService,
  ) {}

  /** `POST …/:id/merge-preview`. */
  async preview(id: string, principal: Principal): Promise<HotelMergePreview> {
    const row = await this.inReview(id, principal);
    const loaded = await this.planner.load(row);
    return toPreview(row, loaded, await this.thumbnailsOf(row, loaded));
  }

  /**
   * `PUT …/:id/review-draft`: the whole draft, over the version it was read at (else 409). It is stored
   * with AMPM's side of every item as the caller saw it, or as this answer shows it where they left it
   * out, so a colleague's later edit is asked about and never written over (D-271).
   */
  async saveDraft(
    id: string,
    body: HotelReviewDraftRequest,
    principal: Principal,
  ): Promise<HotelMergePreview> {
    const row = await this.inReview(id, principal);
    const draft = await this.withOursNow(row, body.draft);
    await this.requests.transaction(async (tx) => {
      const actorId = staffId(principal);
      const written = await this.merges.saveDraft(id, body.baseVersion, draft, actorId, tx);
      if (written !== 1) throw errors.conflict(DRAFT_MOVED);
      const decided = Object.keys(body.draft.decisions).length;
      const after = { reviewVersion: body.baseVersion + 1, decided, verify: body.draft.verify };
      await this.journal.record(id, { action: "update", after: { reviewDraft: after } }, tx);
    });
    return this.preview(row.id, principal);
  }

  /**
   * `POST …/:id/contacts/:rowRef/confirm-channel`: records how the reviewer confirmed a contact's new
   * phone or email out of band, bound to the value they confirmed (409 when it has changed since).
   */
  async confirmChannel(
    id: string,
    rowRef: number,
    body: HotelChannelConfirmRequest,
    principal: Principal,
  ): Promise<HotelMergePreview> {
    const row = await this.inReview(id, principal);
    const loaded = await this.planner.load(row);
    const itemKey = `contact:${rowRef}`;
    const item = loaded.plan.items.find((entry) => entry.key === itemKey);
    if (item === undefined) throw errors.notFound("This request names no such contact");
    if (item.valueHash !== body.valueHash) throw errors.conflict(VALUE_MOVED);
    await this.requests.transaction(async (tx) => {
      const current = await this.requests.lockById(id, tx);
      if (current?.status !== "in_review") throw errors.conflict(NOT_IN_REVIEW);
      const at = new Date();
      await this.merges.addConfirmation(
        {
          requestId: id,
          revision: loaded.input.revision,
          itemKey,
          valueHash: body.valueHash,
          method: body.method,
          note: body.note ?? null,
          confirmedBy: staffId(principal),
        },
        tx,
      );
      const detail = { itemKey, method: body.method };
      await this.journal.event(
        { requestId: id, eventType: "channel_confirmed", actor: staffActor(principal), at, detail },
        tx,
      );
      await this.journal.record(id, { action: "update", after: { channelConfirmed: detail } }, tx);
    });
    return this.preview(id, principal);
  }

  /**
   * The photos' signed thumbnails by item key, so the reviewer sees what clients would (D-278): the
   * request's own, and the hotel's for a photo an earlier merge filed there.
   */
  private async thumbnailsOf(
    row: RequestRow,
    { input, plan }: LoadedPlan,
  ): Promise<Record<string, string>> {
    const photos = plan.items.filter((item) => item.kind === "photo").map((item) => item.key);
    const files = input.files.filter((file) => photos.includes(`photo:${file.id}`));
    const idsOf = (isAdopted: boolean) =>
      files.flatMap((file) => (file.isAdopted === isAdopted && file.mediaId ? file.mediaId : []));
    const [held, filed] = await Promise.all([
      this.media.ownedThumbnailUrls("hotel_info_request", row.id, idsOf(false)),
      row.hotelId === null
        ? new Map<string, string>()
        : this.media.ownedThumbnailUrls("hotel", row.hotelId, idsOf(true)),
    ]);
    return Object.fromEntries(
      files.flatMap((file) => {
        const url = (file.isAdopted ? filed : held).get(file.mediaId ?? "");
        return url === undefined ? [] : [[`photo:${file.id}`, url]];
      }),
    );
  }

  /** The draft with AMPM's side of each item it does not name, as the catalogue holds it now. */
  private async withOursNow(row: RequestRow, draft: HotelReviewDraft): Promise<HotelReviewDraft> {
    const { input } = await this.planner.load(row);
    return fillOurs(draft, planMerge({ ...input, draft }).items);
  }

  /** The request, readable in full by the caller and in review. */
  private async inReview(id: string, principal: Principal): Promise<RequestRow> {
    const row = await this.requests.findById(id);
    if (row === null) throw errors.notFound(NO_SUCH_REQUEST);
    if (!readsFullInfoRequests(principal)) throw errors.forbidden(SUBMISSION_FORBIDDEN);
    if (row.status !== "in_review") throw errors.conflict(NOT_IN_REVIEW);
    return row;
  }
}
