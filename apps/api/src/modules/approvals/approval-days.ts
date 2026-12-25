import { errors, hasDayPassed, indiaDate } from "@ampm/core";

import { storedDay } from "../../db/stored-times.js";

/** What is said of a day that comes after a record's last one: that the record is over, or that the day is too late. */
export interface LateWords {
  readonly ended: string;
  readonly after: string;
}

const OFFER: LateWords = {
  ended: "The offer has ended. Send a new version instead",
  after: "The offer ends before that day. Choose an earlier one",
};

const refuse = (message: string) => errors.validation([{ path: "answerBy", message }]);

/**
 * The day AMPM chose for the family to answer by, as it is stored: today or later in India, and no later than
 * the record itself stands (an offer's last day, unless `late` says it in other words).
 *
 * @example
 * chosenDay("2027-02-12", proposal.validUntil, new Date());
 */
export function chosenDay(
  answerBy: string,
  lastDay: Date | null,
  now: Date,
  late: LateWords = OFFER,
): Date {
  if (hasDayPassed(answerBy, now)) throw refuse("That day has already passed");
  if (lastDay !== null && lastDay < indiaDate(now)) throw refuse(late.ended);
  const day = storedDay(answerBy);
  if (lastDay !== null && day > lastDay) throw refuse(late.after);
  return day;
}

/**
 * The day to answer by when nobody chose one: `withinDays` from today in India, or the record's own last day
 * when that comes first. Never a day already gone, even for an offer that has ended.
 *
 * @example
 * usualDay(7, null, new Date("2027-02-01T06:00:00Z")); // 8 February
 */
export function usualDay(withinDays: number, lastDay: Date | null, now: Date): Date {
  const usual = indiaDate(now, withinDays);
  const soonest = lastDay !== null && lastDay < usual ? lastDay : usual;
  const today = indiaDate(now);
  return soonest < today ? today : soonest;
}
