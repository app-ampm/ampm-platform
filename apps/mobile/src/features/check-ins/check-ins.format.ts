import {
  capitalised,
  countWord,
  formatDay,
  functionStartsAt,
  hasItsDayBegun,
  indiaClock,
  indiaDay,
  insideCounts,
  isOnItsDay,
  listInWords,
  type CheckInGuest,
  type CheckInHome,
  type DayFunction,
  type FunctionCheckIns,
  type GuestInside,
} from "@ampm/core";
import type { Href } from "expo-router";

import { FOOD_WORDS, guestName, peopleWords, SIDE_WORDS } from "@/features/guests/guests.format";
import { isGoingOn } from "@/features/run-of-show/live.format";

/* What stands at the door of a function (TW-50, D-422). Times are India's. No fetching. */

/** How often who is in is read again while guests come: several people stand at a door. */
export const WHILE_THEY_COME_MS = 20_000;

/** Somebody at the door: who they are, and what they answered. */
export type DoorGuest = Pick<
  CheckInGuest,
  "id" | "salutation" | "firstName" | "lastName" | "replies"
>;

/** Which households a page shows: those somebody of whom is still to come, those somebody of whom is in, or all. */
export type DoorList = "to-come" | "in" | "everyone";

export const checkInHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/check-in",
  params: { projectId },
});

/** Guests are let in from the function's own day on; before it nobody is checked in. */
export const isDoorOpen = (fn: DayFunction, now: Date): boolean => hasItsDayBegun(fn, now);

/** The function whose guests come now: the one that goes on, or the one whose day it is; none on any other day. */
export const functionAtDoor = (
  functions: readonly FunctionCheckIns[],
  now: Date,
): FunctionCheckIns | undefined =>
  functions.find(({ function: fn }) => isGoingOn(fn)) ??
  functions.find(({ function: fn }) => fn.endedAt === null && isOnItsDay(fn, now));

/** The one a page opens on: whose guests come now, or the next, or the last once all are over. */
export const openingDoor = (
  functions: readonly FunctionCheckIns[],
  now: Date,
): FunctionCheckIns | undefined =>
  functionAtDoor(functions, now) ??
  functions.find(({ function: fn }) => fn.functionDate >= indiaDay(now)) ??
  functions.at(-1);

/** "of 236 are in", under how many those are (ADoorCheck). */
export function ofWords(entry: FunctionCheckIns): string {
  const { expected, inside } = insideCounts(entry);
  return `of ${expected} ${inside === 1 ? "is" : "are"} in`;
}

/** "181 of 236 are in". */
export function insideWords(entry: FunctionCheckIns): string {
  const { expected, inside } = insideCounts(entry);
  return expected === 0 ? "Nobody has said yes yet" : `${inside} ${ofWords(entry)}`;
}

/** "Three came who hadn’t said yes"; nothing while there are none. */
export function othersWords(entry: FunctionCheckIns): string | null {
  const { others } = insideCounts(entry);
  return others === 0 ? null : `${capitalised(countWord(others))} came who hadn’t said yes`;
}

/** How much of the room has come, from 0 to 1. */
export function insideShare(entry: FunctionCheckIns): number {
  const { expected, inside } = insideCounts(entry);
  return expected === 0 ? 0 : inside / expected;
}

/** "Guests are checked in from the day itself on, 13 Feb 2027"; nothing once it has begun. */
export const notYetWords = (fn: DayFunction, now: Date): string | null =>
  isDoorOpen(fn, now)
    ? null
    : `Guests are checked in from the day itself on, ${formatDay(fn.functionDate)}`;

/** How somebody stands at the door who hasn't said yes; nothing for who has. */
export function replyNote({ replies }: DoorGuest, functionId: string): string | null {
  const reply = replies.find((each) => each.functionId === functionId);
  if (!reply) return "Not invited to this one";
  if (reply.status === "attending") return null;
  if (reply.status === "not_attending") return "Said they can’t come";
  return reply.status === "tentative" ? "Said maybe" : "Hasn’t answered";
}

export const insideOf = (
  { inside }: Pick<FunctionCheckIns, "inside">,
  guestId: string,
): GuestInside | undefined => inside.find((each) => each.guestId === guestId);

/** "In, 19:12". */
export const inSince = ({ at }: GuestInside): string => `In, ${indiaClock(at)}`;

/** Those of a household who are let in with one press: who isn't in yet, and didn't say that they can't come. */
export const togetherAt = (
  guests: readonly DoorGuest[],
  entry: FunctionCheckIns,
): readonly DoorGuest[] =>
  guests.filter((guest) => {
    if (insideOf(entry, guest.id)) return false;
    const reply = guest.replies.find(({ functionId }) => functionId === entry.function.id);
    return reply !== undefined && reply.status !== "not_attending";
  });

/** "Check in both", "Check in all 4". */
export const togetherWords = (count: number): string =>
  count === 2 ? "Check in both" : `Check in all ${count}`;

/** The same in a household's one row, which names whoever is the only one left: "Check in Meera". */
export function homePressWords(together: readonly DoorGuest[], isAlone: boolean): string {
  const [only] = together;
  if (only && together.length === 1) return isAlone ? "Check in" : `Check in ${only.firstName}`;
  return togetherWords(together.length);
}

/** "All veg", "Two veg, one Jain"; nothing while nobody has said what they eat. */
function foodOfAll(guests: readonly CheckInGuest[]): string | null {
  const foods = guests
    .map(({ dietaryPreference: food }) => (food ? FOOD_WORDS[food] : null))
    .filter((food) => food !== null);
  const [first] = foods;
  if (first === undefined) return null;
  if (guests.length === 1) return first;
  if (foods.length === guests.length && foods.every((food) => food === first)) {
    return `All ${first.toLowerCase()}`;
  }
  const kinds = [...new Set(foods)].map((kind) => {
    const count = foods.filter((food) => food === kind).length;
    return `${countWord(count)} ${kind.toLowerCase()}`;
  });
  return capitalised(kinds.join(", "));
}

/** Who a household is at the door, by their first names, and what they eat: "Nisha, Varun and Kiara. All veg". */
export const peopleLine = (guests: readonly CheckInGuest[]): string =>
  [listInWords(guests.map(({ firstName }) => firstName)), foodOfAll(guests)]
    .filter(Boolean)
    .join(". ");

/** How those of a household stand who aren’t simply expected: "Savitri: said they can’t come"; nothing when all are. */
export function standingLine(home: CheckInHome, functionId: string): string | null {
  const [only] = home.guests;
  if (only && home.guests.length === 1) return replyNote(only, functionId);
  const notes = home.guests.map((guest) => ({
    ...{ name: guest.firstName, note: replyNote(guest, functionId) },
  }));
  const kinds = [...new Set(notes.map(({ note }) => note))].filter((note) => note !== null);
  return (
    kinds
      .map((kind) => {
        const names = notes.filter(({ note }) => note === kind).map(({ name }) => name);
        return `${listInWords(names)}: ${kind.charAt(0).toLowerCase()}${kind.slice(1)}`;
      })
      .join(". ") || null
  );
}

/** How many of a household are in: "Both in", "All 4 in", "2 of 3 in"; null while nobody is. */
export function homeInWords({ guests }: CheckInHome, entry: FunctionCheckIns): string | null {
  const count = guests.filter(({ id }) => insideOf(entry, id)).length;
  if (count === 0) return null;
  if (count < guests.length) return `${count} of ${guests.length} in`;
  return count === 2 ? "Both in" : `All ${count} in`;
}

/** Somebody who is in, with whose household they are. */
export interface CameIn {
  readonly guest: CheckInGuest;
  readonly home: CheckInHome;
}

/** Those who came in last, the last of them first. */
export function justCame(
  homes: readonly CheckInHome[],
  { inside }: Pick<FunctionCheckIns, "inside">,
  count: number,
): readonly CameIn[] {
  const last = [...inside].sort((a, b) => b.at.localeCompare(a.at)).slice(0, count);
  return last.flatMap(({ guestId }) => {
    const home = homes.find(({ guests }) => guests.some(({ id }) => id === guestId));
    const guest = home?.guests.find(({ id }) => id === guestId);
    return home && guest ? [{ guest, home }] : [];
  });
}

/** How many are still to come, of those who said yes. */
export function toComeCount(entry: FunctionCheckIns): number {
  const { expected, inside } = insideCounts(entry);
  return expected - inside;
}

/** "Groom’s side, 3 people". */
export const homeLine = ({ side, guests }: CheckInHome): string =>
  `${SIDE_WORDS[side].long}, ${peopleWords(guests.length)}`;

/** What was said once some of them are in: "Rohan Kapoor is in". */
export const areInWords = (guests: readonly DoorGuest[]): string => {
  const [only] = guests;
  if (only && guests.length === 1) return `${guestName(only)} is in`;
  return `${capitalised(countWord(guests.length))} of them are in`;
};

const plain = (words: string): string =>
  words.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The households of a name: every word of it stands in the family's name or in one guest's. */
export function homesNamed(homes: readonly CheckInHome[], search: string): readonly CheckInHome[] {
  const words = plain(search).split(/\s+/).filter(Boolean);
  return homes.filter((home) => {
    const said = plain([home.name, ...home.guests.map(guestName)].join(" "));
    return words.every((word) => said.includes(word));
  });
}

/** The households of one of the page's lists. */
export function homesOn(
  list: DoorList,
  homes: readonly CheckInHome[],
  entry: FunctionCheckIns,
): readonly CheckInHome[] {
  if (list === "everyone") return homes;
  const inside = new Set(entry.inside.map(({ guestId }) => guestId));
  if (list === "in") return homes.filter(({ guests }) => guests.some(({ id }) => inside.has(id)));
  const toCome = new Set(entry.expected.filter((id) => !inside.has(id)));
  return homes.filter(({ guests }) => guests.some(({ id }) => toCome.has(id)));
}

/** "Sangeet, 13 Feb 2027, 19:30". */
export const doorLine = (fn: DayFunction): string =>
  [fn.name, formatDay(fn.functionDate), fn.startTime && indiaClock(functionStartsAt(fn))]
    .filter(Boolean)
    .join(", ");
