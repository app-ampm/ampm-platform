import { Injectable } from "@nestjs/common";
import {
  errors,
  type ClientRequestMessage,
  type ClientRequestMessageListQuery,
  type ClientRequestMessagePage,
  type ClientRequestMove,
  type ClientRequestMoveRequest,
  type ClientRequestOutcome,
  type StaffClientRequestDetail,
} from "@ampm/core";
import { canMoveRequest, looksAfterRequest } from "@ampm/policy";

import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { CommentsRepository } from "../comments/comments.repository.js";
import {
  ClientRequestsRepository,
  peopleOf,
  type RequestPatch,
} from "./client-requests.repository.js";
import { toMessage } from "./client-requests.view.js";
import { RequestAccess } from "./request-access.service.js";
import { RequestCosts } from "./request-costs.service.js";
import { isUnfinished, noSuchMove, REQUEST_FINISHED, requestSubject } from "./request-moves.js";
import { RequestNotices } from "./request-notices.js";

const OUTCOMES: Partial<Record<ClientRequestMove, ClientRequestOutcome>> = {
  answered: "answered",
  accepted: "accepted",
  rejected: "rejected",
};

const NOT_YOURS = "Only whoever has this request can do this. Take it first.";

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

const notTheirs = (to: ClientRequestMove): string =>
  to === "accepted" || to === "rejected" || to === "implemented"
    ? "Only the wedding’s Project Manager or a Super Admin can say this"
    : NOT_YOURS;

/**
 * A family's request as the team answers it (TW-42; permission-matrix §5.9 and §7): whoever has it asks the
 * family back or answers, and a Project Manager or a Super Admin says yes or no to a change. The words of a
 * move, and anything else the team writes to them, are lines of the thread, which the family reads.
 */
@Injectable()
export class TeamRequestsService {
  constructor(
    private readonly access: RequestAccess,
    private readonly costs: RequestCosts,
    private readonly requests: ClientRequestsRepository,
    private readonly comments: CommentsRepository,
    private readonly notices: RequestNotices,
  ) {}

  async get(principal: Principal, id: string): Promise<StaffClientRequestDetail> {
    return this.costs.detail(principal, await this.access.require(principal, id));
  }

  async messages(
    principal: Principal,
    id: string,
    query: ClientRequestMessageListQuery,
  ): Promise<ClientRequestMessagePage> {
    await this.access.require(principal, id);
    const { rows, nextCursor } = await this.comments.page(requestSubject(id), query, false);
    return { items: rows.map(toMessage), nextCursor };
  }

  /** Writes to the family and leaves the request where it stands: how it is going, or an answer to a line of theirs. */
  async write(principal: Principal, id: string, body: string): Promise<ClientRequestMessage> {
    const actorId = staffId(principal);
    const { row, comment } = await this.access.change(principal, id, async (stored, tx) => {
      if (stored.status === "submitted") throw errors.conflict("Take this request first");
      if (!isUnfinished(stored)) throw errors.conflict(REQUEST_FINISHED);
      if (!looksAfterRequest(toPolicyPrincipal(principal), peopleOf(stored))) {
        throw errors.forbidden(NOT_YOURS);
      }
      const line = { subject: requestSubject(id), authorUserId: actorId, body, isInternal: false };
      return { row: stored, comment: await this.comments.create(line, tx) };
    });
    await this.notices.wrote(row);
    return toMessage(comment);
  }

  async move(
    principal: Principal,
    id: string,
    { status, message }: ClientRequestMoveRequest,
  ): Promise<StaffClientRequestDetail> {
    const actorId = staffId(principal);
    const moved = await this.access.change(principal, id, async (row, tx) => {
      const why = noSuchMove(row, status);
      if (why !== null) throw errors.conflict(why);
      if (!canMoveRequest(toPolicyPrincipal(principal), peopleOf(row), row.status, status)) {
        throw errors.forbidden(notTheirs(status));
      }
      const accepts = status === "accepted";
      const cost = accepts ? await this.costs.assertMayAccept(principal, row, tx) : null;
      if (message !== undefined) {
        const subject = requestSubject(id);
        const line = { subject, authorUserId: actorId, body: message, isInternal: false };
        await this.comments.create(line, tx);
      }
      const changed = await this.requests.update(id, patchFor(status, actorId), actorId, tx);
      await this.access.record(row, { before: { status: row.status }, after: { status } }, tx);
      await this.costs.accepted(row, cost, actorId, tx);
      return changed;
    });
    await this.notices.moved(moved, status, message !== undefined);
    await this.costs.announce(moved.projectId);
    return this.costs.detail(principal, moved);
  }
}
