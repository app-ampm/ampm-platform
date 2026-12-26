import {
  shortDayOfWeek,
  type DayWithoutRoom,
  type RoomOnBoard,
  type RoomPerson,
  type WeddingRooming,
} from "@ampm/core";

import { guestsWords } from "@/features/guests/guests.format";

import { inWords, whoWords } from "./rooming.format";

/* Who is at the wedding on a day their room is not theirs, in words (TW-55, D-396). Pure, no fetching. */

/** Some of one room who come before it starts, or go home after it ends, on the same day. */
export interface GuestsWithoutRoom extends Pick<DayWithoutRoom, "end" | "day"> {
  readonly key: string;
  readonly room: RoomOnBoard;
  readonly people: readonly RoomPerson[];
}

/** The same people of one room together, in the order of the days. */
export function guestsWithoutRoom({
  rooms,
  daysWithoutRoom,
}: Pick<WeddingRooming, "rooms" | "daysWithoutRoom">): readonly GuestsWithoutRoom[] {
  const groups = new Map<string, GuestsWithoutRoom>();
  for (const { roomId, guestId, end, day } of daysWithoutRoom) {
    const room = rooms.find(({ id }) => id === roomId);
    const person = room?.people.find((each) => each.guestId === guestId);
    if (!room || !person) continue;
    const key = [roomId, end, day].join(" ");
    const people = [...(groups.get(key)?.people ?? []), person];
    groups.set(key, { key, room, people, end, day });
  }
  return [...groups.values()];
}

/**
 * How many they are, over the board.
 *
 * @example
 * countWithoutRoom(groups); // "13 guests have a night without a room"
 */
export function countWithoutRoom(groups: readonly GuestsWithoutRoom[]): string {
  const count = new Set(groups.flatMap(({ people }) => people.map(({ guestId }) => guestId))).size;
  return `${guestsWords(count)} ${count === 1 ? "has" : "have"} a night without a room`;
}

/**
 * One line of them.
 *
 * @example
 * withoutRoomLine(group); // "They come on Thu 11 Feb, room 201 starts on Fri 12 Feb"
 */
export function withoutRoomLine({ room, people, end, day }: GuestsWithoutRoom): string {
  const isOne = people.length === 1;
  const on = shortDayOfWeek(day);
  return end === "comes_before"
    ? `${isOne ? "Comes" : "They come"} on ${on}, ${inWords(room)} starts on ${shortDayOfWeek(room.checkIn)}`
    : `${isOne ? "Goes" : "They go"} home on ${on}, ${inWords(room)} ends on ${shortDayOfWeek(room.checkOut)}`;
}

/** Whose they are, under their names. */
export const homesOf = ({ people }: GuestsWithoutRoom): string =>
  [...new Set(people.map(({ household }) => household.name))].join(", ");

/** What an opened room says of it: one line for each group of its people. */
export const linesOfRoom = (
  groups: readonly GuestsWithoutRoom[],
  roomId: string,
): readonly string[] =>
  groups
    .filter(({ room }) => room.id === roomId)
    .map((group) => `${whoWords(group.people)}: ${lowerFirst(withoutRoomLine(group))}.`);

const lowerFirst = (words: string): string => words.charAt(0).toLowerCase() + words.slice(1);
