import {
  capitalised,
  countWord,
  dayOfWeek,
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

/** From when on a function is of the evening. */
const EVENING_FROM = "17:00";

/** What a function's day is called on the day itself: "tonight", or "today" for one of the morning or without an hour. */
const dayWord = ({ startTime }: DayFunction): string =>
  startTime !== null && startTime >= EVENING_FROM ? "tonight" : "today";

/** Over what happens when at it: "Tonight". */
export const sheetTitle = (fn: DayFunction): string => capitalised(dayWord(fn));

export interface ConsoleHead {
  readonly title: string;
  /** After the wedding's name; undefined where its days say enough. */
  readonly line: string | undefined;
}

/**
 * What the page is about now, as its title: the function that goes on, or what comes next.
 *
 * @example
 * consoleHead(functions, now); // { title: "Sangeet, tonight", line: "Saturday 13 February, Lakeside Lawn" }
 */
export function consoleHead(functions: readonly FunctionRunOfShow[], now: Date): ConsoleHead {
  const on = functions.map(({ function: fn }) => fn).filter(isGoingOn);
  const [first] = on;
  if (first) {
    return {
      title: `${listInWords(on.map(({ name }) => name))}, ${dayWord(first)}`,
      line: [dayOfWeek(first.functionDate), on.length === 1 && first.venue]
        .filter(Boolean)
        .join(", "),
    };
  }
  const next = functionInHand(functions, now);
  if (!next) return { title: "Every function is over", line: undefined };
  const { name, functionDate } = next.function;
  if (functionDate === indiaDay(now)) {
    return { title: `The ${name} is next`, line: dayOfWeek(functionDate) };
  }
  const isAnyOver = todaysFunctions(functions, now).length > 0;
  return {
    title: isAnyOver ? "Nothing more is on today" : "Nothing is on today",
    line: `next is the ${name} on ${functionWhen(next)}`,
  };
}

/** When the next one is: "Today, 19:30", or its day in full. */
export const nextWhen = (entry: FunctionRunOfShow, now: Date): string => {
  const { functionDate, startTime } = entry.function;
  return functionDate === indiaDay(now)
    ? ["Today", startTime].filter(Boolean).join(", ")
    : functionWhen(entry);
};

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
