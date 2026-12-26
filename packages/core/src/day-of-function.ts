import { indiaMoment } from "./dates";
import { functionStartsAt, type FunctionStart } from "./readiness";

const HOUR_MS = 60 * 60_000;
/** A function that starts at one in the morning is set up the evening before. */
const HOURS_BEFORE = 6;
/** The next morning still belongs to it: the last guests of a Sangeet leave long after midnight. */
const HOURS_AFTER = 24 + 6;

/**
 * Whether it is a function's day for those who run it, on the clock in India: from midnight, or six hours before it
 * starts when that is earlier, until six the next morning. Hospitality sets one live on its day alone (D-419).
 *
 * @example
 * isOnItsDay({ functionDate: "2027-02-13", startTime: "19:30" }, new Date("2027-02-13T14:00:00Z")); // true
 */
export function isOnItsDay(start: FunctionStart, now: Date): boolean {
  const midnight = indiaMoment(start.functionDate, "00:00").getTime();
  const from = Math.min(midnight, functionStartsAt(start).getTime() - HOURS_BEFORE * HOUR_MS);
  return now.getTime() >= from && now.getTime() < midnight + HOURS_AFTER * HOUR_MS;
}
