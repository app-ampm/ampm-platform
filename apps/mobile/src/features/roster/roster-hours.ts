import { indiaClock, type Shift } from "@ampm/core";

/*
 * The hours over a function's shifts (ARoster), and where each shift stands under them. Hours are India's. No fetching.
 */

const HOUR_MS = 60 * 60_000;
/** India's clock is half an hour off the world's hours, so its own are found with this added. */
const HALF_HOUR_MS = HOUR_MS / 2;

/** More than this many beside each other can't be read. */
const MOST_MARKS = 10;
/** How far apart the marks may stand, in hours: the first with few enough of them. */
const STEPS = [1, 2, 3, 4, 6, 12, 24] as const;

type Times = Pick<Shift, "startsAt" | "endsAt">;

export interface HourMark {
  readonly label: string;
  /** From 0 to 1 along the row. */
  readonly at: number;
}

export interface Hours {
  readonly from: number;
  readonly until: number;
  readonly marks: readonly HourMark[];
}

/** The hour in India a moment falls in. */
const hourOf = (ms: number): number =>
  Math.floor((ms + HALF_HOUR_MS) / HOUR_MS) * HOUR_MS - HALF_HOUR_MS;

/**
 * The hours a function's shifts run over, from the one the first starts in; null where there are none.
 *
 * @example
 * hoursOver(shifts)?.marks.map(({ label }) => label); // ["16:00", "17:00", … "00:00"]
 */
export function hoursOver(shifts: readonly Times[]): Hours | null {
  if (shifts.length === 0) return null;
  const from = hourOf(Math.min(...shifts.map(({ startsAt }) => Date.parse(startsAt))));
  const last = Math.max(...shifts.map(({ endsAt }) => Date.parse(endsAt)));
  const hours = Math.max(1, Math.ceil((last - from) / HOUR_MS));
  const step = STEPS.find((each) => Math.ceil(hours / each) <= MOST_MARKS) ?? Math.ceil(hours / 10);
  const count = Math.ceil(hours / step);
  const marks = Array.from({ length: count }, (_, index) => ({
    label: indiaClock(new Date(from + index * step * HOUR_MS).toISOString()),
    at: index / count,
  }));
  return { from, until: from + count * step * HOUR_MS, marks };
}

export interface Place {
  readonly start: number;
  readonly end: number;
}

/** Where a shift stands under the hours, from 0 to 1. */
export function placeUnder({ from, until }: Hours, { startsAt, endsAt }: Times): Place {
  const at = (iso: string): number => (Date.parse(iso) - from) / (until - from);
  return { start: at(startsAt), end: at(endsAt) };
}
