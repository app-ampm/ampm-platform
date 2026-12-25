import {
  addDays,
  indiaDay,
  type GuestCallOutcome,
  type GuestRemindersPolicy,
  type HomeCallReason,
} from "@ampm/core";

import { callDay } from "../messages/chase-days.js";
import type { HomeAsks } from "../messages/guest-asks.repository.js";

/*
 * Whether a home is to be called, why, and from which day (TW-53, D-375). Worked out from what it answered, was sent and
 * told us, each time the list is read, so nothing has to be put on the list or taken off it.
 */

/** A home with something still open: a function nobody answered for, or a maybe. */
export interface OpenHome {
  readonly hasUnanswered: boolean;
  /** When the last maybe was written down; null when there is none. */
  readonly maybeAt: Date | null;
  /** It replied from its link, which takes no second reply. */
  readonly hasReplied: boolean;
  readonly asks: HomeAsks;
  readonly lastCall: {
    readonly outcome: GuestCallOutcome;
    readonly calledAt: Date;
    readonly callAgainOn: string | null;
  } | null;
}

/** What holds for all homes of a wedding. */
export interface CallRules {
  readonly today: string;
  /** The last day to answer. */
  readonly replyBy: string | null;
  readonly policy: GuestRemindersPolicy;
}

export interface WhyCall {
  readonly reason: HomeCallReason;
  readonly from: string;
}

/** After a call: the day they named, else the next day for one nobody answered, and a few days for one who did. */
function afterCall(
  { outcome, calledAt, callAgainOn }: NonNullable<OpenHome["lastCall"]>,
  hasUnanswered: boolean,
  { policy }: CallRules,
): WhyCall {
  const on = indiaDay(calledAt);
  switch (outcome) {
    case "wrong_number":
      return { reason: "wrong_number", from: on };
    case "call_back":
      return { reason: "asked_back", from: callAgainOn ?? on };
    case "no_answer":
      return { reason: "no_answer", from: callAgainOn ?? addDays(on, 1) };
    case "answered":
      return {
        reason: hasUnanswered ? "still_open" : "maybe",
        from: callAgainOn ?? addDays(on, policy.everyDays),
      };
  }
}

/** Before any call, for one that has not answered: once its reminders are over, or the last day to answer is. */
function whenQuiet({ asks }: OpenHome, { replyBy, policy }: CallRules): WhyCall | null {
  const quietFrom = callDay(asks, policy);
  const lateFrom = replyBy && addDays(replyBy, 1);
  if (lateFrom && (quietFrom === null || lateFrom < quietFrom)) {
    return { reason: "last_day", from: lateFrom };
  }
  return quietFrom === null ? null : { reason: "quiet", from: quietFrom };
}

/**
 * Why a home is to be called and from when, which may be a day still to come; null when there is no telling yet, since
 * nobody has asked it anything.
 *
 * @example
 * whyCall({ …, lastCall: { outcome: "call_back", calledAt, callAgainOn: "2026-11-14" } }, rules);
 * // { reason: "asked_back", from: "2026-11-14" }
 */
export function whyCall(home: OpenHome, rules: CallRules): WhyCall | null {
  const { hasUnanswered, maybeAt, hasReplied, asks, lastCall } = home;
  // A wrong number that was put right since, and written to: that call says nothing any more.
  const isPutRight =
    lastCall?.outcome === "wrong_number" &&
    asks.askedAt !== null &&
    asks.askedAt > lastCall.calledAt;
  if (lastCall && !isPutRight) return afterCall(lastCall, hasUnanswered, rules);
  if (hasUnanswered && hasReplied) return { reason: "new_function", from: rules.today };
  if (hasUnanswered && asks.failedAt) {
    return { reason: "not_arrived", from: indiaDay(asks.failedAt) };
  }
  if (hasUnanswered) return whenQuiet(home, rules);
  if (maybeAt === null) return null;
  return { reason: "maybe", from: addDays(indiaDay(maybeAt), rules.policy.everyDays) };
}
