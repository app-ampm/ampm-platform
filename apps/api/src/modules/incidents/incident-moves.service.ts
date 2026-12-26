import { Injectable } from "@nestjs/common";
import {
  errors,
  isIncidentOpen,
  lineKindOf,
  type IncidentGiveRequest,
  type IncidentHolder,
  type IncidentMoveRequest,
  type IncidentStatus,
  type WeddingIncidents,
} from "@ampm/core";
import { canTransition, hasTransition } from "@ampm/policy";

import { assertAsSeen, ChangedMeanwhile, isFromList, type AsSeen } from "../../common/as-seen.js";
import type { Access } from "../../common/request-context.js";
import { whenItHappened } from "../../common/when-it-happened.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { IncidentBoard } from "./incident-board.service.js";
import { IncidentHolders, type StoredIncidentHolder } from "./incident-holders.service.js";
import { INCIDENT } from "./incident-keys.js";
import { IncidentNotices } from "./incident-notices.js";
import { IncidentRecord, type IncidentAt, type IncidentStep } from "./incident-record.service.js";
import type { IncidentPatch, IncidentRow } from "./incidents.repository.js";

/** Either from a page or from a phone's list, which saw who had it, or where it was. */
export type IncidentGive = AsSeen<IncidentGiveRequest, IncidentHolder | null>;
export type IncidentMove = AsSeen<IncidentMoveRequest, IncidentStatus>;

const REOPEN_FIRST = "It is fixed. Open it again first";
const NOBODY_HAS_IT = "Nobody has it yet. Give it to somebody first";
const SAY_WHAT_FIXED_IT = "Write what fixed it. A critical one isn’t done without";

/** What a move writes, by where it goes. */
type Move = Exclude<IncidentStatus, "assigned" | "open"> | "back";

interface Happening {
  readonly status: IncidentStatus;
  readonly text: string | null;
  readonly actorId: string;
  /** When it happened, as they say; `now` is the server's own. */
  readonly when: Date;
  readonly now: Date;
}

const PATCHES: Readonly<Record<Move, (it: Happening) => IncidentPatch>> = {
  in_progress: () => ({}),
  escalated: ({ when }) => ({ escalatedAt: when }),
  resolved: ({ when, actorId, text }) => ({
    resolvedAt: when,
    resolvedByUserId: actorId,
    resolutionNotes: text,
    nextCheckAt: null,
  }),
  closed: ({ when }) => ({ closedAt: when }),
  // It is nobody's from now on where nobody had it, so its minutes start again.
  back: ({ now }) => ({
    openSince: now,
    resolvedAt: null,
    resolvedByUserId: null,
    resolutionNotes: null,
    closedAt: null,
  }),
};

const moveOf = (status: IncidentStatus): Move =>
  status === "open" || status === "assigned" ? "back" : status;

/** Who has an incident and where it is (permission-matrix §7, AC-14.1 to AC-14.3, D-411). */
@Injectable()
export class IncidentMoves {
  constructor(
    private readonly records: WeddingRecords,
    private readonly holders: IncidentHolders,
    private readonly record: IncidentRecord,
    private readonly board: IncidentBoard,
    private readonly notices: IncidentNotices,
  ) {}

  /** Whoever runs the wedding gives it to somebody, whoever had it before. The route asks for that right. */
  async give(
    principal: Principal,
    access: Access,
    at: IncidentAt,
    request: IncidentGive,
  ): Promise<WeddingIncidents> {
    const { projectId } = at;
    await this.records.requireOpen(principal, access, projectId);
    const actorId = staffId(principal);
    const held = await this.holders.toStored(projectId, request.holder);
    const nextCheckAt = request.nextCheckAt === null ? null : new Date(request.nextCheckAt);
    let isNew = false;
    const change = (row: IncidentRow): IncidentStep | null => {
      isNew = !isTheirs(row, held);
      if (!isNew && row.nextCheckAt?.getTime() === nextCheckAt?.getTime()) return null;
      assertHeldAsSeen(row, request);
      if (!isIncidentOpen(row.status)) throw errors.conflict(REOPEN_FIRST);
      const after = { nextCheckAt: request.nextCheckAt };
      const before = { nextCheckAt: row.nextCheckAt?.toISOString() ?? null };
      // The same person at another time: it stays where it is.
      if (!isNew) return { patch: { nextCheckAt }, before, after };
      const { toName, ...who } = held;
      const happenedAt = whenItHappened(request.happenedAt, new Date(), row.reportedAt);
      return {
        patch: { ...who, status: "assigned", nextCheckAt },
        line: { kind: "given", happenedAt, authorUserId: actorId, toName },
        before: { ...before, status: row.status, holder: row.holder?.name ?? row.assignedName },
        after: {
          ...after,
          ...{ status: "assigned", holder: toName, happenedAt: happenedAt.toISOString() },
        },
      };
    };
    await this.record.write(at, actorId, change, request.writeDown);
    if (isNew) await this.notices.given({ projectId, actorId }, held.assignedUserId);
    return this.board.read(projectId);
  }

  /** Somebody is on it, it goes up, it is fixed, closed, or back. */
  async move(
    principal: Principal,
    access: Access,
    at: IncidentAt,
    request: IncidentMove,
  ): Promise<WeddingIncidents> {
    const { projectId } = at;
    await this.records.requireOpen(principal, access, projectId);
    const actorId = staffId(principal);
    const { status, text } = request;
    const change = (row: IncidentRow): IncidentStep | null => {
      if (isThere(row, request)) return null;
      assertAsSeen(row, request);
      assertMoves(principal, projectId, row, request);
      const now = new Date();
      const when = whenItHappened(request.happenedAt, now, row.reportedAt);
      const move = moveOf(status);
      const line = { happenedAt: when, authorUserId: actorId, body: text };
      return {
        patch: { status, ...PATCHES[move]({ status, text, actorId, when, now }) },
        line: { ...line, kind: lineKindOf(status) },
        before: { status: row.status },
        after: { status, text, happenedAt: when.toISOString() },
      };
    };
    const { row, isChanged } = await this.record.write(at, actorId, change, request.writeDown);
    if (isChanged) await this.tell({ projectId, actorId }, status, row);
    return this.board.read(projectId);
  }

  private async tell(
    by: { readonly projectId: string; readonly actorId: string },
    status: IncidentStatus,
    row: IncidentRow,
  ): Promise<void> {
    const move = moveOf(status);
    if (move === "escalated") await this.notices.wentUp(by);
    if (move === "resolved") await this.notices.fixed(by, row);
    if (move === "back") await this.notices.reopened(by, row);
  }
}

/** Whether they have it already. */
const isTheirs = (row: IncidentRow, held: StoredIncidentHolder): boolean =>
  row.assignedUserId === held.assignedUserId &&
  row.assignedName === held.assignedName &&
  row.assignedPhone === held.assignedPhone;

/** The name of whoever has it, for a clash that says so. */
const holderOf = (row: IncidentRow): string =>
  row.holder?.name ?? row.assignedName ?? "Nobody has it";

function assertHeldAsSeen(row: IncidentRow, request: IncidentGive): void {
  if ("version" in request) return assertAsSeen(row, request);
  const { seen } = request;
  const isAsSeen =
    row.assignedUserId === (seen?.userId ?? null) &&
    (row.assignedUserId !== null || row.assignedName === (seen?.name ?? null));
  if (!isAsSeen) throw new ChangedMeanwhile(holderOf(row));
}

/** Whether it is there already, with the same words where a phone's list brings any: two may fix one, each their way. */
function isThere(row: IncidentRow, request: IncidentMove): boolean {
  if (row.status !== request.status) return false;
  const { text } = request;
  const isSaid = text === null || row.updates.some(({ body }) => body === text);
  if (isFromList(request) && !isSaid) throw new ChangedMeanwhile(row.status);
  return true;
}

/** What a move needs before it is written: that it goes from there to here, whose it is to say, and its words. */
function assertMoves(
  principal: Principal,
  projectId: string,
  row: IncidentRow,
  { status: to, text }: IncidentMove,
): void {
  const { status: from, assignedUserId, assignedName, severity } = row;
  const isHeld = assignedUserId !== null || assignedName !== null;
  // Giving it to somebody is not a move of its own, and one that is back is whose it was.
  const isBack = to === "open" || to === "assigned";
  if (to === "in_progress" && !isHeld && isIncidentOpen(from)) throw errors.conflict(NOBODY_HAS_IT);
  if (!hasTransition(INCIDENT, from, to) || (isBack && isIncidentOpen(from))) {
    throw errors.conflict("An incident doesn’t go from there to here");
  }
  if (isBack && isHeld !== (to === "assigned")) throw new ChangedMeanwhile(from);
  const facts = { projectId, ...(assignedUserId ? { assigneeId: assignedUserId } : {}) };
  if (!canTransition(toPolicyPrincipal(principal), INCIDENT, from, to, facts)) {
    throw errors.forbidden("This isn’t yours to say");
  }
  if (to === "resolved" && severity === "critical" && text === null) {
    throw errors.validation([{ path: "text", message: SAY_WHAT_FIXED_IT }]);
  }
}
