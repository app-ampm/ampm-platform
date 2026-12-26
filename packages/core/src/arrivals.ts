import { lastingWords, minutesOf } from "./clock-times";
import { backAt } from "./rides";
import type { Journey } from "./schemas";
import { stillTravelling } from "./trips";

const DAY = 24 * 60;
/** As early as a flight or a train comes: a time further before its own is one of the next day. */
export const EARLIEST = 120;

/**
 * How late somebody is who now comes at this time: minutes, below nothing when they are early; null when they are on time.
 *
 * @example
 * lateFrom("23:30", "00:10"); // 40
 * lateFrom("10:40", "10:25"); // -15
 */
export function lateFrom(time: string, now: string): number | null {
  const later = (minutesOf(now) - minutesOf(time) + DAY) % DAY;
  if (later === 0) return null;
  return later >= DAY - EARLIEST ? later - DAY : later;
}

/** "40 min late", "15 min early". */
export const lateWords = (minutes: number): string =>
  `${lastingWords(Math.abs(minutes))} ${minutes < 0 ? "early" : "late"}`;

/**
 * When they come as it now stands: their own day and time, and as much later as it is late.
 *
 * @example
 * expectedAt({ date: "2027-02-12", time: "23:30", lateBy: 40 }); // { date: "2027-02-13", time: "00:10" }
 */
export function expectedAt({
  date,
  time,
  lateBy,
}: Pick<Journey, "date" | "time" | "lateBy">): Pick<Journey, "date" | "time"> {
  return time === null || lateBy === null
    ? { date, time }
    : backAt({ date, time, minutes: lateBy });
}

export interface ArrivalCounts {
  readonly here: number;
  /** Still to come, and not late as far as anybody knows. */
  readonly due: number;
  readonly late: number;
}

/**
 * How many of those who come on these journeys are here, how many are due and how many are late.
 *
 * @example
 * arrivalCounts(journeys); // { here: 142, due: 38, late: 2 }
 */
export function arrivalCounts(journeys: readonly Journey[]): ArrivalCounts {
  const count = (which: (journey: Journey) => boolean): number =>
    journeys.filter(which).flatMap(stillTravelling).length;
  const isHere = ({ arrivedAt }: Journey): boolean => arrivedAt !== null;
  const isLate = (journey: Journey): boolean => !isHere(journey) && (journey.lateBy ?? 0) > 0;
  return {
    here: count(isHere),
    due: count((journey) => !isHere(journey) && !isLate(journey)),
    late: count(isLate),
  };
}
