import { Injectable } from "@nestjs/common";
import {
  errors,
  type ClientRequestCorrect,
  type ClientRequestPeople,
  type StaffClientRequestDetail,
} from "@ampm/core";
import { canRequest, looksAfterRequest } from "@ampm/policy";

import { withItsFunction } from "../../db/wedding-functions.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import {
  ClientRequestsRepository,
  OPEN_REQUEST,
  peopleOf,
  type RequestPatch,
  type RequestRow,
} from "./client-requests.repository.js";
import { RequestAccess } from "./request-access.service.js";
import { NO_COST, RequestCosts } from "./request-costs.service.js";
import { isUnfinished, noTaking, REQUEST_FINISHED } from "./request-moves.js";
import { RequestNotices } from "./request-notices.js";
import { RequestTeam } from "./request-team.service.js";

const NOT_YOURS = "Only whoever has this request, or runs the wedding, can do this";

/** What of a request the team may put right, as it is stored. */
const wordsOf = (row: RequestRow): ClientRequestCorrect => ({
  title: row.title,
  requestType: row.requestType,
  topic: row.topic,
  functionId: row.functionId,
});

/**
 * Who has a family's request, and what it is called and about (TW-42, D-320, D-321). Somebody takes one, which
 * starts it; whoever has it, a Project Manager or a Super Admin gives it to somebody else. It is only ever with
 * somebody who can open it.
 */
@Injectable()
export class RequestHolding {
  constructor(
    private readonly access: RequestAccess,
    private readonly costs: RequestCosts,
    private readonly requests: ClientRequestsRepository,
    private readonly team: RequestTeam,
    private readonly notices: RequestNotices,
  ) {}

  /**
   * Takes a request on, which starts it. One somebody has already is taken over by those who decide on it
   * (a Project Manager, a Super Admin), and stays where it stands.
   */
  async take(principal: Principal, id: string): Promise<StaffClientRequestDetail> {
    const actorId = staffId(principal);
    const taken = await this.access.change(principal, id, async (row, tx) => {
      const caller = toPolicyPrincipal(principal);
      if (!canRequest(caller, "update", peopleOf(row))) throw errors.forbidden();
      const why = noTaking(caller, row);
      if (why !== null) throw errors.conflict(why);
      return this.pass(row, actorId, actorId, tx);
    });
    return this.costs.detail(principal, taken);
  }

  /** Who it can be given to. */
  async people(principal: Principal, id: string): Promise<ClientRequestPeople> {
    const row = await this.access.require(principal, id);
    this.assertLooksAfter(principal, row);
    return { items: await this.team.choices(principal, row) };
  }

  /** Gives it to somebody else, who is told. One nobody had is started by it. */
  async give(principal: Principal, id: string, userId: string): Promise<StaffClientRequestDetail> {
    const actorId = staffId(principal);
    const given = await this.access.change(principal, id, async (row, tx) => {
      this.assertLooksAfter(principal, row);
      if (!isUnfinished(row)) throw errors.conflict(REQUEST_FINISHED);
      if (row.assignee && row.assignedUserId === userId) {
        throw errors.conflict(`${row.assignee.name} has this request already`);
      }
      await this.team.assertChoice(principal, row, userId);
      return this.pass(row, userId, actorId, tx);
    });
    await this.notices.given(given, actorId);
    return this.costs.detail(principal, given);
  }

  /** Puts right what it is called, its kind and what it is about, while AMPM still has to answer it. */
  async correct(
    principal: Principal,
    id: string,
    after: ClientRequestCorrect,
  ): Promise<StaffClientRequestDetail> {
    const actorId = staffId(principal);
    const change = this.access.change(principal, id, async (row, tx) => {
      this.assertLooksAfter(principal, row);
      if (!OPEN_REQUEST.includes(row.status)) {
        throw errors.conflict("This request is answered, so it stays as it was asked");
      }
      await this.assertStaysOpen(row, after);
      // What is no change any more costs nothing.
      const patch = after.requestType === "change_request" ? after : { ...after, ...NO_COST };
      const changed = await this.requests.update(id, patch, actorId, tx);
      await this.access.record(row, { before: wordsOf(row), after }, tx);
      return changed;
    });
    return this.costs.detail(principal, await withItsFunction(change));
  }

  private async pass(
    row: RequestRow,
    userId: string,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<RequestRow> {
    const started: RequestPatch =
      row.status === "submitted" ? { status: "under_review", statusSince: new Date() } : {};
    const changed = await this.requests.update(
      row.id,
      { assignedUserId: userId, ...started },
      actorId,
      tx,
    );
    const before = { assignedUserId: row.assignedUserId, status: row.status };
    const after = { assignedUserId: userId, status: changed.status };
    await this.access.record(row, { before, after }, tx);
    return changed;
  }

  private assertLooksAfter(principal: Principal, row: RequestRow): void {
    if (looksAfterRequest(toPolicyPrincipal(principal), peopleOf(row))) return;
    throw errors.forbidden(NOT_YOURS);
  }

  /** The Hotel team opens a request because it is about a hotel: one that no longer is leaves nobody holding it. */
  private async assertStaysOpen(row: RequestRow, { topic }: ClientRequestCorrect): Promise<void> {
    const { assignee } = row;
    if (!assignee || row.topic !== "hotel" || topic === "hotel") return;
    const able = await this.team.openers({ ...peopleOf(row), isAboutHotel: false }, [assignee.id]);
    if (able.length > 0) return;
    throw errors.conflict(
      `${assignee.name} couldn’t open it any more. Give it to someone on the wedding first.`,
    );
  }
}
