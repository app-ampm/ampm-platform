import {
  capitalised,
  countWord,
  dayOfWeek,
  indiaClock,
  indiaDay,
  listInWords,
  ON_SITE_ROLE_WORDS,
  shiftDay,
  shortDayOfWeek,
  type DayFunction,
  type DayPerson,
  type Shift,
  type WeddingRoster,
} from "@ampm/core";

/*
 * The words of a wedding's roster (TW-72, D-409, D-410): who is on it, when, and what is new to them. Days and times are
 * India's. No fetching.
 */

/** Somebody's line on the roster. */
export interface RosterRow {
  readonly person: DayPerson;
  /** What they are there for: "Production", "Guests and cars". */
  readonly roles: string;
  /** They have shifts and are off the wedding's team. */
  readonly isGone: boolean;
  readonly shifts: readonly Shift[];
}

export const isStanding = ({ status }: Pick<Shift, "status">): boolean => status !== "cancelled";

const rolesOf = (shifts: readonly Shift[]): string => {
  const roles = [...new Set(shifts.map(({ role }) => ON_SITE_ROLE_WORDS[role]))];
  return capitalised(listInWords(roles.map((role) => role.toLowerCase())));
};

/** Everybody on it, in the order they first arrive. */
export function rosterRows({ shifts, people }: WeddingRoster): RosterRow[] {
  const known = new Set(people.map(({ id }) => id));
  const byPerson = new Map<string, Shift[]>();
  for (const shift of shifts) {
    const { id } = shift.person;
    byPerson.set(id, [...(byPerson.get(id) ?? []), shift]);
  }
  return [...byPerson.values()].flatMap((theirs) => {
    const [first] = theirs;
    if (!first) return [];
    const { person } = first;
    const standing = theirs.filter(isStanding);
    const roles = rolesOf(standing.length > 0 ? standing : theirs);
    return [{ person, roles, isGone: !known.has(person.id), shifts: theirs }];
  });
}

/** The shifts at one function, or at none of them for null, each person's beside each other. */
export function shiftsAt(roster: WeddingRoster, fn: DayFunction | null): Shift[] {
  const { functions, shifts } = roster;
  const isHere = ({ functionId }: Shift): boolean =>
    fn ? functionId === fn.id : !functions.some(({ id }) => id === functionId);
  const here = { ...roster, shifts: shifts.filter(isHere) };
  return rosterRows(here).flatMap((row) => row.shifts);
}

const counted = (count: number, one: string, many: string): string =>
  `${countWord(count)} ${count === 1 ? one : many}`;

/** "Nine people over three days"; undefined while nobody is on it. */
export function rosterLine(shifts: readonly Shift[]): string | undefined {
  const standing = shifts.filter(isStanding);
  if (standing.length === 0) return undefined;
  const people = new Set(standing.map(({ person }) => person.id)).size;
  const days = new Set(standing.map(({ startsAt }) => shiftDay(startsAt))).size;
  return capitalised(`${counted(people, "person", "people")} over ${counted(days, "day", "days")}`);
}

const standingCounts = (shifts: readonly Shift[]) => {
  const standing = shifts.filter(isStanding);
  return { shifts: standing.length, people: new Set(standing.map(({ person }) => person.id)).size };
};

/** What stands beside the shifts (ARoster): how many there are, who hears of them, and AMPM's own limit. */
export function rosterNote({ shifts, longestDayHours }: WeddingRoster) {
  const count = standingCounts(shifts);
  const isNew = shifts.some(({ isToTell }) => isToTell);
  return {
    title: capitalised(
      `${counted(count.shifts, "shift", "shifts")}, ${counted(count.people, "person", "people")}`,
    ),
    text: [
      isNew
        ? "Each of them hears only what is new for them, once you send it."
        : "Everybody has been sent the times that stand here.",
      `Our rule is ${longestDayHours} hours a day at most.`,
    ].join(" "),
  };
}

/** "16:00 to 01:00". */
export const shiftTimes = ({ startsAt, endsAt }: Pick<Shift, "startsAt" | "endsAt">): string =>
  `${indiaClock(startsAt)} to ${indiaClock(endsAt)}`;

/** The day of a shift where it isn't its function's: the setting up, the evening before. */
export function otherDay({ startsAt }: Pick<Shift, "startsAt">, fn: DayFunction | null) {
  const day = shiftDay(startsAt);
  return fn?.functionDate === day ? null : shortDayOfWeek(day);
}

/** What there is to know of a shift besides its times. */
export function shiftNews({ status, onDutyAt, offDutyAt }: Shift): string | null {
  if (status === "planned") return "Not sent yet";
  if (status === "on_duty" && onDutyAt) return `There since ${indiaClock(onDutyAt)}`;
  if (status === "off_duty" && offDutyAt) return `Went at ${indiaClock(offDutyAt)}`;
  return null;
}

/** Where a shift is, in a sentence: "the Sangeet", or what somebody is there for where it is at no function. */
export function placeOf({ functionId, role }: Shift, functions: readonly DayFunction[]): string {
  const fn = functions.find(({ id }) => id === functionId);
  return fn ? `the ${fn.name}` : ON_SITE_ROLE_WORDS[role].toLowerCase();
}

/** A shift in one breath: "Nisha P., the Sangeet, 16:00 to 01:00. Not sent yet". */
export function shiftSpoken(shift: Shift, functions: readonly DayFunction[]): string {
  const { person } = shift;
  const place = placeOf(shift, functions);
  if (!isStanding(shift)) return `${person.name} is off ${place}, and hasn’t heard so yet`;
  const words = `${person.name}, ${place}, ${shiftTimes(shift)}`;
  return [words, shiftNews(shift)].filter(Boolean).join(". ");
}

const NAMED_MOST = 4;

/** Who hears something when everyone is sent their times; null when nothing is new to anybody. */
export function sendWords(shifts: readonly Shift[]): string | null {
  const names = shifts.filter(({ isToTell }) => isToTell).map(({ person }) => person);
  const people = [...new Map(names.map((person) => [person.id, person.name])).values()];
  if (people.length === 0) return null;
  const who =
    people.length > NAMED_MOST
      ? `${capitalised(countWord(people.length))} people`
      : listInWords(people);
  const verb = people.length === 1 ? "hears" : "hear";
  return `${who} ${verb} of what is new for them. Nobody else is told anything.`;
}

/** Where a new shift starts from: the function that is next, or the last one. */
export function nextFunction(functions: readonly DayFunction[], now: Date): DayFunction | null {
  const today = indiaDay(now);
  return functions.find(({ functionDate }) => functionDate >= today) ?? functions.at(-1) ?? null;
}

/** One of the reader's own shifts: "Sangeet", "Saturday 13 February. Function lead". */
export function ownShift(shift: Shift, functions: readonly DayFunction[]) {
  const fn = functions.find(({ id }) => id === shift.functionId) ?? null;
  const role = ON_SITE_ROLE_WORDS[shift.role];
  const day = dayOfWeek(shiftDay(shift.startsAt));
  return {
    title: fn?.name ?? role,
    detail: [day, fn ? role : null, fn?.venue].filter(Boolean).join(". "),
    notes: shift.notes ?? undefined,
  };
}
