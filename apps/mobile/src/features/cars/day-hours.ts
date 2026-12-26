import { minutesOf, type Ride } from "@ampm/core";

const HOUR = 60;
/** The board's own day: from eight in the morning until six. */
const USUAL = { from: 8 * HOUR, until: 18 * HOUR } as const;
/** How many hours stand under it at most. */
const MOST_TICKS = 8;

export interface DayHours {
  /** Minutes into the day; `until` may lie past midnight. */
  readonly from: number;
  readonly until: number;
  /** The hours written under it: 480 is "08:00". */
  readonly ticks: readonly number[];
}

type Out = Pick<Ride, "time" | "minutes">;

/**
 * The hours a day of rides is drawn over: the usual ones, and as many more as its first and last ride need.
 *
 * @example
 * dayHours([{ time: "06:30", minutes: 60 }]).from; // 360
 */
export function dayHours(rides: readonly Out[]): DayHours {
  const starts = rides.map(({ time }) => minutesOf(time));
  const ends = rides.map(({ time, minutes }) => minutesOf(time) + minutes);
  const step = (span: number): number => {
    const hours = [2, 3, 4, 6].find((each) => span / (each * HOUR) < MOST_TICKS) ?? 6;
    return hours * HOUR;
  };
  const from = Math.min(USUAL.from, ...starts);
  const until = Math.max(USUAL.until, ...ends);
  const each = step(until - from);
  const first = Math.floor(from / each) * each;
  const last = Math.ceil(until / each) * each;
  const count = (last - first) / each + 1;
  return {
    from: first,
    until: last,
    ticks: Array.from({ length: count }, (_, at) => first + at * each),
  };
}

/** Where a ride stands on them, and how wide it is, in per cent. */
export function placeOf({ time, minutes }: Out, { from, until }: DayHours) {
  const share = (length: number): number => (length / (until - from)) * 100;
  return { left: share(minutesOf(time) - from), width: share(minutes) };
}

/** An hour under them: "08:00"; past midnight it starts again, "02:00". */
export const tickWords = (minutes: number): string =>
  `${String((minutes / HOUR) % 24).padStart(2, "0")}:00`;
