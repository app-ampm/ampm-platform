import { Injectable } from "@nestjs/common";
import {
  errors,
  type ClientRequestMessageListQuery,
  type ClientRequestMessagePage,
  type ClientRequestMove,
  type ClientRequestMoveRequest,
  type ClientRequestOutcome,
  type StaffClientRequest,
} from "@ampm/core";
import { canMoveRequest, canRequest, hasTransition } from "@ampm/policy";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { CommentsRepository } from "../comments/comments.repository.js";
import {
  ClientRequestsRepository,
  peopleOf,
  type RequestPatch,
  type RequestRow,
} from "./client-requests.repository.js";
import { toMessage, toStaffRequest } from "./client-requests.view.js";
import { RequestNotices } from "./request-notices.js";
import { requestScope } from "./request-scope.js";

const ENTITY = "client_request";
const FINISHED = "This request is finished";

const OUTCOMES: Partial<Record<ClientRequestMove, ClientRequestOutcome>> = {
  answered: "answered",
  accepted: "accepted",
  rejected: "rejected",
};

/** What is stored of a move: an answer with who gave it, one that is done keeps its answer, any other has none. */
function patchFor(status: ClientRequestMove, actorId: string): RequestPatch {
  const statusSince = new Date();
  const outcome = OUTCOMES[status];
  if (outcome !== undefined) {
    return { status, statusSince, outcome, respondedByUserId: actorId, respondedAt: statusSince };
  }
  if (status === "implemented" || status === "closed") return { status, statusSince };
  return { status, statusSince, outcome: null, respondedByUserId: null, respondedAt: null };
}

/** Why no one makes this move, whoever they are; null when somebody does. */
function noSuchMove(
  { status: from, requestType }: RequestRow,
  to: ClientRequestMove,
): string | null {
  if (from === to) return "This request already stands there";
  if (from === "submitted") return "Take this request first";
  if (hasTransition(ENTITY, from, to, { kind: requestType })) return null;
  if (from === "withdrawn" || from === "closed") return FINISHED;
  if (from !== "under_review") return "This request can’t move there";
  if (to === "answered") return "Say yes or no to a change, not only an answer";
  return to === "accepted" || to === "rejected"
    ? "Only a change is said yes or no to. Answer this one."
    : "Answer this request first";
}

const notTheirs = (to: ClientRequestMove): string =>
  to === "accepted" || to === "rejected" || to === "implemented"
    ? "Only the wedding’s Project Manager or a Super Admin can say this"
    : "Only whoever has this request can do this. Take it first.";

/**
 * A family's requests as the team works on them (TW-42; permission-matrix §5.9 and §7): somebody takes one,
 * asks the family back or answers it, and a Project Manager or a Super Admin says yes or no to a change. The
 * words of a move are a line of the thread, which the family reads. One out of the caller's reach is the 404
 * of one that is not there.
 */
@Injectable()
export class TeamRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly requests: ClientRequestsRepository,
    private readonly comments: CommentsRepository,
    private readonly notices: RequestNotices,
    private readonly audit: AuditService,
  ) {}

  async get(principal: Principal, id: string): Promise<StaffClientRequest> {
    return toStaffRequest(await this.require(principal, id));
  }

  async messages(
    principal: Principal,
    id: string,
    query: ClientRequestMessageListQuery,
  ): Promise<ClientRequestMessagePage> {
    await this.require(principal, id);
    const subject = { entityType: ENTITY, entityId: id } as const;
    const { rows, nextCursor } = await this.comments.page(subject, query, false);
    return { items: rows.map(toMessage), nextCursor };
  }

  /**
   * Takes a request on, which starts it. One somebody has already is taken over by those who decide on it
   * (a Project Manager, a Super Admin), and stays where it stands.
   */
  async take(principal: Principal, id: string): Promise<StaffClientRequest> {
    const actorId = staffId(principal);
    const taken = await this.change(principal, id, async (row, tx) => {
      const caller = toPolicyPrincipal(principal);
      if (!canRequest(caller, "update", peopleOf(row))) throw errors.forbidden();
      // What its family could still take back is not finished yet.
      if (!hasTransition(ENTITY, row.status, "withdrawn")) throw errors.conflict(FINISHED);
      if (row.assignedUserId === actorId) throw errors.conflict("You have this request already");
      if (row.assignee && !canRequest(caller, "approve", peopleOf(row))) {
        throw errors.conflict(`${row.assignee.name} has this request already`);
      }
      const started: RequestPatch =
        row.status === "submitted" ? { status: "under_review", statusSince: new Date() } : {};
      const patch = { assignedUserId: actorId, ...started };
      const after = { assignedUserId: actorId, status: started.status ?? row.status };
      const before = { assignedUserId: row.assignedUserId, status: row.status };
      const changed = await this.requests.update(id, patch, actorId, tx);
      await this.record(row, { before, after }, tx);
      return changed;
    });
    return toStaffRequest(taken);
  }

  async move(
    principal: Principal,
    id: string,
    { status, message }: ClientRequestMoveRequest,
  ): Promise<StaffClientRequest> {
    const actorId = staffId(principal);
    const moved = await this.change(principal, id, async (row, tx) => {
      const why = noSuchMove(row, status);
      if (why !== null) throw errors.conflict(why);
      if (!canMoveRequest(toPolicyPrincipal(principal), peopleOf(row), row.status, status)) {
        throw errors.forbidden(notTheirs(status));
      }
      if (message !== undefined) {
        const subject = { entityType: ENTITY, entityId: id } as const;
        const line = { subject, authorUserId: actorId, body: message, isInternal: false };
        await this.comments.create(line, tx);
      }
      const changed = await this.requests.update(id, patchFor(status, actorId), actorId, tx);
      await this.record(row, { before: { status: row.status }, after: { status } }, tx);
      return changed;
    });
    await this.notices.moved(moved, status);
    return toStaffRequest(moved);
  }

  private async record(
    { id, projectId }: RequestRow,
    change: { readonly before: unknown; readonly after: unknown },
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const event = { action: "update", entityType: ENTITY, entityId: id, projectId } as const;
    await this.audit.record({ ...event, ...change }, tx);
  }

  /** Runs one change of a request in the caller's reach, on the row as it then stands. */
  private async change<T>(
    principal: Principal,
    id: string,
    work: (row: RequestRow, tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    await this.require(principal, id);
    return this.prisma.$transaction(async (tx) => {
      await this.requests.lock(id, tx);
      return work(await this.require(principal, id, tx), tx);
    });
  }

  private async require(
    principal: Principal,
    id: string,
    tx?: Prisma.TransactionClient,
  ): Promise<RequestRow> {
    const row = await this.requests.find(id, requestScope(principal), tx);
    if (!row) throw errors.notFound();
    return row;
  }
}
