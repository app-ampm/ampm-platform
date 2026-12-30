import { Injectable } from "@nestjs/common";
import {
  errors,
  NEVER_LEFT_OUT,
  type ClosingAnswerRequest,
  type ClosingAskRequest,
  type ClosingItemParam,
  type ClosingList,
} from "@ampm/core";
import { canTransition, hasTransition } from "@ampm/policy";

import { assertAsSeen } from "../../common/as-seen.js";
import type { Access } from "../../common/request-context.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { EXCEPTION } from "../readiness/readiness-keys.js";
import { ClosingItemRecord, type ItemChange } from "./closing-item-record.service.js";
import type { ClosingItemRow } from "./closing-list.repository.js";
import { ClosingLists } from "./closing-list.service.js";
import { isAllAskedFor, NO_EXCEPTION, standingOf } from "./closing-list.view.js";
import { ClosingNotices } from "./closing-notices.js";
import type { OpenOf } from "./closing-records.service.js";

type Standing = "none" | NonNullable<ClosingItemRow["exceptionStatus"]>;

/** Something is open that nobody asked about, so a yes would be about more than was said. */
const MORE_IS_OPEN = "More is open since somebody asked for this. Take that back and ask again";

/** Refuses a step §7 has not. */
function assertStep(from: Standing, to: Standing): void {
  if (hasTransition(EXCEPTION, from, to)) return;
  throw errors.conflict(
    to === "asked" ? "Somebody asked for this already" : "Nobody is waiting on this",
  );
}

const asked = (
  row: ClosingItemRow,
  open: OpenOf,
  actorId: string,
  request: ClosingAskRequest,
): ItemChange => {
  const from = standingOf(row, open) ?? "none";
  if (row.status === "done") throw errors.conflict("This is ticked, so it needs no leave");
  assertStep(from, "asked");
  assertAsSeen(row, request);
  const { reason, cover } = request;
  return {
    patch: {
      ...NO_EXCEPTION,
      ...{ exceptionStatus: "asked", exceptionReason: reason, exceptionCover: cover },
      ...{ exceptionAskedBy: actorId, exceptionAskedAt: new Date() },
      exceptionOpen: [...open.ids],
    },
    action: "update",
    before: { exception: from },
    after: { exception: "asked", reason, cover, open: open.ids },
  };
};

const answered = (
  row: ClosingItemRow,
  open: OpenOf,
  actorId: string,
  request: ClosingAnswerRequest,
): ItemChange => {
  const to = request.isAllowed ? "allowed" : "refused";
  assertStep(standingOf(row, open) ?? "none", to);
  assertAsSeen(row, request);
  if (request.isAllowed && !isAllAskedFor(row, open)) throw errors.conflict(MORE_IS_OPEN);
  const { answer } = request;
  return {
    patch: {
      ...{ exceptionStatus: to, exceptionAnswer: answer },
      ...{ exceptionAnsweredBy: actorId, exceptionAnsweredAt: new Date() },
    },
    action: "approve",
    before: { exception: "asked" },
    after: { exception: to, answer },
  };
};

/**
 * Leave to close a wedding with an item still open (AC-15.6, D-427): whoever settles the item asks, and only a Super Admin
 * answers. It has no time at which it ends, since the wedding is closed for good, but it is for what was open when somebody
 * asked: what turns up later is asked about again, and so is all of it once the wedding is opened again (D-449). Whoever
 * asked may answer too when they are a Super Admin, and both are on the record. The final account is never left out.
 */
@Injectable()
export class ClosingExceptions {
  constructor(
    private readonly record: ClosingItemRecord,
    private readonly lists: ClosingLists,
    private readonly notices: ClosingNotices,
  ) {}

  async ask(
    principal: Principal,
    access: Access,
    at: ClosingItemParam,
    request: ClosingAskRequest,
  ): Promise<ClosingList> {
    await this.record.require(principal, access, at);
    if (at.key === NEVER_LEFT_OUT) {
      throw errors.conflict("A wedding can’t be closed without its final account");
    }
    const actorId = staffId(principal);
    await this.record.write(principal, at, (row, open) => asked(row, open, actorId, request));
    await this.notices.asked(at.projectId, actorId);
    return this.lists.read(principal, access, at.projectId);
  }

  async answer(
    principal: Principal,
    access: Access,
    at: ClosingItemParam,
    request: ClosingAnswerRequest,
  ): Promise<ClosingList> {
    await this.record.require(principal, access, at);
    this.assertAnswers(principal, at);
    const actorId = staffId(principal);
    const row = await this.record.write(principal, at, (item, open) =>
      answered(item, open, actorId, request),
    );
    await this.notices.answered(at.projectId, row.exceptionAskedBy, actorId);
    return this.lists.read(principal, access, at.projectId);
  }

  /** Takes back what was asked, or, for a Super Admin, what was allowed. */
  async takeBack(principal: Principal, access: Access, at: ClosingItemParam): Promise<ClosingList> {
    await this.record.require(principal, access, at);
    let wasAllowed = false;
    const row = await this.record.write(principal, at, (item, open) => {
      const from = standingOf(item, open) ?? "none";
      wasAllowed = from === "allowed";
      if (wasAllowed) this.assertAnswers(principal, at);
      const to = from === "allowed" ? "ended" : "none";
      if (from !== "asked" && from !== "allowed") assertStep(from, "ended");
      return {
        patch: to === "ended" ? { exceptionStatus: "ended" } : NO_EXCEPTION,
        action: "update",
        before: { exception: from },
        after: { exception: to },
      };
    });
    if (wasAllowed) {
      await this.notices.ended(at.projectId, row.exceptionAskedBy, staffId(principal));
    }
    return this.lists.read(principal, access, at.projectId);
  }

  private assertAnswers(principal: Principal, { projectId }: ClosingItemParam): void {
    const caller = toPolicyPrincipal(principal);
    if (canTransition(caller, EXCEPTION, "asked", "allowed", { projectId })) return;
    throw errors.forbidden("Only a Super Admin can answer this");
  }
}
