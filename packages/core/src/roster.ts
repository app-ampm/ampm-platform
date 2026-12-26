import { addDays } from "./calendar";
import { indiaClock, indiaDay } from "./dates";
import type { ShiftElsewhere } from "./schemas/roster";

/*
 * What a wedding's roster warns of (TW-72, D-409): somebody in two places at once, and a day longer than AMPM's own
 * limit. Neither stops anything, so it is worked out where it is shown.
 */

/** From when to when somebody works. A shift of the wedding has an id; one at another wedding has none. */
export interface WorkSpan extends ShiftElsewhere {
  readonly id?: string;
}

export interface TwoPlaces {
  readonly userId: string;
  readonly first: WorkSpan;
  /** The one that starts while the first is on. */
  readonly second: WorkSpan;
}

export interface LongDay {
  readonly userId: string;
  /** The day it starts on. */
  readonly day: string;
  readonly from: string;
  readonly until: string;
  /** What is worked of it, and what is not. */
  readonly workedMinutes: number;
  readonly breakMinutes: number;
}

const MINUTE_MS = 60_000;
/** Until this time of night, a shift belongs to the evening before. */
const NEW_DAY = "04:00";

const at = (moment: string): number => Date.parse(moment);
const byStart = (a: WorkSpan, b: WorkSpan): number => at(a.startsAt) - at(b.startsAt);

/** The day somebody would say a shift is on: one that starts at one in the morning is the night before's. */
export function shiftDay(startsAt: string): string {
  const day = indiaDay(new Date(startsAt));
  return indiaClock(startsAt) < NEW_DAY ? addDays(day, -1) : day;
}

function groupBy<Item>(items: readonly Item[], keyOf: (item: Item) => string): Map<string, Item[]> {
  const groups = new Map<string, Item[]>();
  for (const item of items) groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item]);
  return groups;
}

/** Two shifts at other weddings are not this wedding's to warn of. */
const isOurs = (...spans: readonly WorkSpan[]): boolean => spans.some(({ id }) => id !== undefined);

/**
 * Who is to be in two places at once, pair by pair.
 *
 * @example
 * twoPlaces([haldi, sangeet]); // [{ userId, first: haldi, second: sangeet }]
 */
export function twoPlaces(spans: readonly WorkSpan[]): TwoPlaces[] {
  return [...groupBy(spans, ({ userId }) => userId)].flatMap(([userId, theirs]) => {
    const sorted = [...theirs].sort(byStart);
    return sorted.flatMap((first, index) =>
      sorted
        .slice(index + 1)
        .filter((second) => at(second.startsAt) < at(first.endsAt) && isOurs(first, second))
        .map((second) => ({ userId, first, second })),
    );
  });
}

/** What is worked of some spans of one day, however they overlap. */
function workedMinutes(sorted: readonly WorkSpan[]): number {
  let until = 0;
  let worked = 0;
  for (const { startsAt, endsAt } of sorted) {
    worked += Math.max(0, at(endsAt) - Math.max(at(startsAt), until));
    until = Math.max(until, at(endsAt));
  }
  return worked / MINUTE_MS;
}

function dayOf(userId: string, day: string, spans: readonly WorkSpan[]): LongDay {
  const sorted = [...spans].sort(byStart);
  const [from = ""] = sorted.map(({ startsAt }) => startsAt);
  const until = sorted.reduce((last, { endsAt }) => (at(endsAt) > at(last) ? endsAt : last), from);
  const worked = workedMinutes(sorted);
  const breakMinutes = (at(until) - at(from)) / MINUTE_MS - worked;
  return { userId, day, from, until, workedMinutes: worked, breakMinutes };
}

/**
 * The days on which somebody works longer than the limit, the longest first.
 *
 * @example
 * longDays([haldi, sangeet], 12); // [{ userId, day: "2027-02-13", workedMinutes: 960, breakMinutes: 120, … }]
 */
export function longDays(spans: readonly WorkSpan[], longestDayHours: number): LongDay[] {
  const days = groupBy(spans, ({ userId, startsAt }) => `${userId} ${shiftDay(startsAt)}`);
  return [...days]
    .filter(([, theirs]) => isOurs(...theirs))
    .map(([key, theirs]) => {
      const [userId = "", day = ""] = key.split(" ");
      return dayOf(userId, day, theirs);
    })
    .filter(({ workedMinutes: worked }) => worked > longestDayHours * 60)
    .sort((a, b) => b.workedMinutes - a.workedMinutes);
}
