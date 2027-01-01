import {
  dayOfWeek,
  indiaClock,
  longDays,
  shiftDay,
  twoPlaces,
  type DayPerson,
  type LongDay,
  type Shift,
  type TwoPlaces,
  type WeddingRoster,
  type WorkSpan,
} from "@ampm/core";

import { firstNameOf } from "@/features/wedding-requests/queue.format";

import { isStanding, placeOf } from "./roster.format";

/*
 * What a wedding's roster warns of (Admin-Roster, D-409, D-410): somebody in two places at once, a day that is longer than
 * AMPM's own limit, and who could take a part of it. Nothing is stopped. No fetching.
 */

/** Somebody else for one of the shifts of a long day, who is free then and has no long day by it. */
export interface Relief {
  readonly shift: Shift;
  readonly person: DayPerson;
}

export interface RosterWarning {
  readonly key: string;
  readonly title: string;
  readonly text: string;
  /** The wedding's own shifts it is about; the last is the one to look at. */
  readonly shifts: readonly Shift[];
  readonly relief: Relief | null;
}

const HOUR = 60;

/** "18 hours", "1 hour 30 minutes". */
export function hoursInWords(minutes: number): string {
  const hours = Math.floor(minutes / HOUR);
  const rest = minutes % HOUR;
  const parts = [
    hours > 0 ? `${hours} ${hours === 1 ? "hour" : "hours"}` : null,
    rest > 0 ? `${rest} minutes` : null,
  ];
  return parts.filter(Boolean).join(" ");
}

const toSpan = ({ id, person, startsAt, endsAt }: Shift): WorkSpan => ({
  id,
  userId: person.id,
  startsAt,
  endsAt,
});

const spansOf = ({ shifts, elsewhere }: WeddingRoster): WorkSpan[] => [
  ...shifts.filter(isStanding).map(toSpan),
  ...elsewhere,
];

/** The wedding's own shifts whose person is somewhere else at the same time. */
export const clashIds = (roster: WeddingRoster): ReadonlySet<string> =>
  new Set(
    twoPlaces(spansOf(roster)).flatMap(({ first, second }) =>
      shiftsOf(roster, [first, second]).map(({ id }) => id),
    ),
  );

/** Whether these spans leave their person in one place at a time, on days within the limit. */
const isFair = (spans: readonly WorkSpan[], limit: number): boolean =>
  twoPlaces(spans).length === 0 && longDays(spans, limit).length === 0;

/** The shortest shift that makes a long day short enough again, and the first who could take it. */
function reliefFor(roster: WeddingRoster, { userId, day }: LongDay): Relief | null {
  const { shifts, people, longestDayHours: limit } = roster;
  const spans = spansOf(roster);
  const length = ({ startsAt, endsAt }: Shift) => Date.parse(endsAt) - Date.parse(startsAt);
  const theirs = shifts
    .filter(({ status }) => status === "planned" || status === "confirmed")
    .filter(({ person, startsAt }) => person.id === userId && shiftDay(startsAt) === day)
    .sort((a, b) => length(a) - length(b));
  for (const shift of theirs) {
    const left = spans.filter((span) => span.userId === userId && span.id !== shift.id);
    if (longDays(left, limit).some((other) => other.day === day)) continue;
    const taker = people.find(({ id }) => {
      if (id === userId) return false;
      const own = spans.filter((span) => span.userId === id);
      return isFair([...own, { ...toSpan(shift), userId: id }], limit);
    });
    if (taker) return { shift, person: taker };
  }
  return null;
}

/** The wedding's own among some spans. */
const shiftsOf = ({ shifts }: WeddingRoster, spans: readonly WorkSpan[]): Shift[] =>
  spans.flatMap(({ id }) => shifts.find((shift) => shift.id === id) ?? []);

const nameOf = ({ shifts, people }: WeddingRoster, userId: string): string =>
  shifts.find(({ person }) => person.id === userId)?.person.name ??
  people.find(({ id }) => id === userId)?.name ??
  "Somebody";

function clash(roster: WeddingRoster, { userId, first, second }: TwoPlaces): RosterWarning {
  const shifts = shiftsOf(roster, [first, second]);
  const isOnePlace = shifts.length === 2 && shifts[0]?.functionId === shifts[1]?.functionId;
  const place = ({ id }: WorkSpan): string => {
    const shift = shifts.find((it) => it.id === id);
    if (!shift) return "another wedding";
    // Twice at one function: what for tells them apart.
    return placeOf(isOnePlace ? { ...shift, functionId: null } : shift, roster.functions);
  };
  const until = `${place(first)} until ${indiaClock(first.endsAt)}`;
  const from = `${place(second)} from ${indiaClock(second.startsAt)}`;
  const day = dayOfWeek(shiftDay(second.startsAt));
  return {
    key: `clash-${userId}-${first.startsAt}-${second.startsAt}`,
    title: `${firstNameOf(nameOf(roster, userId))} is in two places`,
    text: `On ${day}: ${until}, and ${from}.`,
    shifts,
    relief: null,
  };
}

function longOne(roster: WeddingRoster, long: LongDay): RosterWarning {
  const { userId, day, from, until, workedMinutes, breakMinutes } = long;
  const total = hoursInWords(workedMinutes + breakMinutes);
  const rest = breakMinutes > 0 ? `, with a break of ${hoursInWords(breakMinutes)}` : "";
  const theirs = roster.shifts.filter(
    ({ person, startsAt, status }) =>
      person.id === userId && shiftDay(startsAt) === day && status !== "cancelled",
  );
  const times = `${indiaClock(from)} to ${indiaClock(until)}`;
  return {
    key: `long-${userId}-${day}`,
    title: `${firstNameOf(nameOf(roster, userId))} works ${total}`,
    text: `From ${times} on ${dayOfWeek(day)}${rest}. Our rule is ${roster.longestDayHours}.`,
    shifts: theirs,
    relief: reliefFor(roster, long),
  };
}

/**
 * What is wrong with a roster as it stands, the worst first: two places at once, then the longest day.
 *
 * @example
 * const [first, ...others] = rosterWarnings(roster);
 */
export function rosterWarnings(roster: WeddingRoster): RosterWarning[] {
  const spans = spansOf(roster);
  return [
    ...twoPlaces(spans).map((pair) => clash(roster, pair)),
    ...longDays(spans, roster.longestDayHours).map((long) => longOne(roster, long)),
  ];
}

/** What would be wrong if this shift stood as it is typed, in place of the one it changes; null when nothing would. */
export function warningOf(roster: WeddingRoster, typed: Shift): RosterWarning | null {
  const others = roster.shifts.filter(({ id }) => id !== typed.id);
  const next = { ...roster, shifts: [...others, typed] };
  return (
    rosterWarnings(next).find(({ shifts }) => shifts.some(({ id }) => id === typed.id)) ?? null
  );
}
