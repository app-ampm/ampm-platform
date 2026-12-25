import { Injectable } from "@nestjs/common";
import {
  errors,
  type GuestCounts,
  type GuestCountsQuery,
  type GuestListQuery,
  type GuestPage,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import type { Principal } from "../../policy/principal.types.js";
import { GuestListRepository } from "./guest-list.repository.js";
import { answersInReach, guestsInScope } from "./guest-reach.js";
import type { Answers } from "./guest-rows.js";
import { toListedGuest } from "./guests.view.js";

/**
 * The guests in lists (TW-50, AC-23.1, AC-23.2): over every wedding the reader is on, or in one of them. A wedding
 * out of their reach has no guests here, as one that is not there.
 */
@Injectable()
export class GuestLists {
  constructor(private readonly guests: GuestListRepository) {}

  async list(principal: Principal, { scope }: Access, query: GuestListQuery): Promise<GuestPage> {
    const answers = answersFor(principal, query);
    const { rows, nextCursor } = await this.guests.list(
      guestsInScope(principal, scope),
      answers,
      query,
    );
    return { items: rows.map((row) => toListedGuest(row, answers !== null)), nextCursor };
  }

  async counts(
    principal: Principal,
    { scope }: Access,
    query: GuestCountsQuery,
  ): Promise<GuestCounts> {
    return this.guests.counts(guestsInScope(principal, scope), answersFor(principal, query), query);
  }
}

/** The answers the caller reads. Asking the list about answers they may not read would tell them those answers. */
function answersFor(
  principal: Principal,
  { functionId, attendance }: Pick<GuestCountsQuery, "functionId" | "attendance">,
): Answers {
  const answers = answersInReach(principal);
  if (answers === null && (functionId !== undefined || attendance !== undefined)) {
    throw errors.forbidden("You cannot see what guests answered");
  }
  return answers;
}
