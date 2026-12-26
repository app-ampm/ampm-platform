import {
  capitalised,
  countWord,
  functionStartsAt,
  indiaDay,
  indiaMoment,
  listInWords,
  type DayFunction,
  type FunctionRunOfShow,
  type Journey,
} from "@ampm/core";

import { arrivalsOf } from "@/features/arrivals/arrivals.format";
import { arrivingOn, type Arriving } from "@/features/arrivals/arriving";
import { isGoingOn } from "@/features/run-of-show/live.format";
import { functionWhen } from "@/features/wedding-readiness/readiness.format";

/* What stands on the console of a wedding's day (TW-76, D-421). Times are India's. No fetching. */

const HOUR_MS = 60 * 60_000;
/** How long somebody who has not come yet stays on the console; the arrivals page has them after that. */
const WAITED_MS = 3 * HOUR_MS;

const isOver = ({ endedAt }: DayFunction): boolean => endedAt !== null;

/** Those of today, and any that still goes on from the night before. */
export function todaysFunctions(
  functions: readonly FunctionRunOfShow[],
  now: Date,
): readonly FunctionRunOfShow[] {
  const today = indiaDay(now);
  return functions.filter(({ function: fn }) => fn.functionDate === today || isGoingOn(fn));
}

/** What the console is about now: the function that goes on, or the next that has yet to begin, today or later. */
export function functionInHand(
  functions: readonly FunctionRunOfShow[],
  now: Date,
): FunctionRunOfShow | undefined {
  const today = indiaDay(now);
  return (
    functions.find(({ function: fn }) => isGoingOn(fn)) ??
    functions.find(({ function: fn }) => !isOver(fn) && fn.functionDate >= today)
  );
}

/** Under the page's title: "The Sangeet is going on", or what comes next. */
export function consoleLine(functions: readonly FunctionRunOfShow[], now: Date): string {
  const on = functions.filter(({ function: fn }) => isGoingOn(fn));
  if (on.length > 0) {
    const names = listInWords(on.map(({ function: { name } }) => `the ${name}`));
    return capitalised(`${names} ${on.length === 1 ? "is" : "are"} going on`);
  }
  const next = functionInHand(functions, now);
  if (!next) return "Every function is over";
  const { function: fn } = next;
  return fn.functionDate === indiaDay(now)
    ? `The ${fn.name} is next`
    : `Nothing is on today. The ${fn.name} is next, ${functionWhen(next)}`;
}

/**
 * How long it is until a function begins; null once its hour has come, and for one without an hour.
 *
 * @example
 * untilWords(sangeet, now); // "In 2 h 10 min"
 */
export function untilWords(fn: DayFunction, now: Date): string | null {
  if (fn.startTime === null) return null;
  const minutes = Math.ceil((functionStartsAt(fn).getTime() - now.getTime()) / 60_000);
  if (minutes <= 0 || minutes >= 24 * 60) return null;
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
  return `In ${[hours > 0 && `${hours} h`, rest > 0 && `${rest} min`].filter(Boolean).join(" ")}`;
}

export interface DueArrivals {
  /** Who should have come and has not, and who comes within the hour, the longest due first. */
  readonly soon: readonly Arriving[];
  /** Whether anybody is still to come today at all. */
  readonly isAnyLeft: boolean;
}

/** Who is due about now, a flight of last night that lands after midnight among them. */
export function dueArrivals(journeys: readonly Journey[], now: Date): DueArrivals {
  const today = indiaDay(now);
  const read = {
    journeys: arrivalsOf({ journeys: [...journeys] }),
    cars: undefined,
    homes: undefined,
  };
  const days = [...new Set(read.journeys.map(({ date }) => date))].filter((day) => day <= today);
  const due = days
    .sort()
    .slice(-2)
    .flatMap((day) => arrivingOn(day, read))
    .filter(({ journey }) => journey.arrivedAt === null);
  const soon = due.filter(({ at }) => {
    if (at.time === null) return false;
    const wait = indiaMoment(at.date, at.time).getTime() - now.getTime();
    return wait <= HOUR_MS && wait >= -WAITED_MS;
  });
  return { soon, isAnyLeft: due.some(({ at }) => at.date >= today) };
}

/** "Two more are due"; undefined where all are shown. */
export const moreDue = (count: number): string | undefined =>
  count > 0 ? `${capitalised(countWord(count))} more ${count === 1 ? "is" : "are"} due` : undefined;
