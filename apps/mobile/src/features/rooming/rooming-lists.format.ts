import {
  formatNearDay,
  type HotelRoomingList,
  type RoomingListChanges,
  type TakenRoomingList,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

/* The words of the list a hotel gets of its rooms (TW-55, AC-30.4, D-385). No fetching. */

const counted = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

/** "12 rooms, 31 guests" */
export const sizeWords = ({ rooms, guests }: Pick<TakenRoomingList, "rooms" | "guests">): string =>
  `${counted(rooms, "room", "rooms")}, ${counted(guests, "guest", "guests")}`;

/** "4 rooms added, 2 changed, 1 gone"; null when the hotel still knows everything. */
export function changeWords({ added, changed, gone }: RoomingListChanges): string | null {
  const parts = [
    { count: added, word: "added" },
    { count: changed, word: "changed" },
    { count: gone, word: "gone" },
  ].filter(({ count }) => count > 0);
  const [first, ...rest] = parts;
  if (!first) return null;
  return [
    `${counted(first.count, "room", "rooms")} ${first.word}`,
    ...rest.map(({ count, word }) => `${count} ${word}`),
  ].join(", ");
}

/** Whether the hotel has the right list, and which it got last. */
export interface ListStanding {
  readonly tone: StatusTone;
  readonly label: string;
  readonly detail: string | null;
}

/**
 * How the last list a hotel got stands beside the rooms as they are.
 *
 * @example
 * listStanding(list, new Date());
 * // { tone: "danger", label: "Out of date", detail: "4 rooms added, 2 changed since." }
 */
export function listStanding({ given: [last], since }: HotelRoomingList): ListStanding {
  if (!last || !since) return { tone: "neutral", label: "Not given yet", detail: null };
  const changes = changeWords(since);
  return changes === null
    ? { tone: "success", label: "The hotel has it", detail: null }
    : { tone: "danger", label: "Out of date", detail: `${changes} since.` };
}

/** "40 rooms, 97 guests on 12 February, to Reservations"; null while the hotel has none. */
export const givenListWords = (
  { given: [last] }: Pick<HotelRoomingList, "given">,
  now: Date,
): string | null =>
  last ? `${sizeWords(last)} on ${formatNearDay(last.givenAt, now)}, to ${last.givenTo}` : null;

/** What of the rooms is not on the list, and what the hotel has to be told beside it. */
export function listNotes({ now, leftOut }: Pick<HotelRoomingList, "now" | "leftOut">): string[] {
  const { unconfirmed, kept, leavers } = leftOut;
  return [
    unconfirmed > 0 &&
      (unconfirmed === 1
        ? "1 room isn’t confirmed, so it isn’t on the list."
        : `${unconfirmed} rooms aren’t confirmed, so they aren’t on the list.`),
    kept > 0 &&
      (kept === 1
        ? "1 room is kept for somebody, with no name for the hotel yet."
        : `${kept} rooms are kept for somebody, with no names for the hotel yet.`),
    leavers > 0 &&
      (leavers === 1
        ? "1 person in a room isn’t coming and is left off."
        : `${leavers} people in rooms aren’t coming and are left off.`),
    now.apart > 0 &&
      (now.apart === 1
        ? "1 of the rooms was booked apart from those the hotel holds. Tell them."
        : `${now.apart} of the rooms were booked apart from those the hotel holds. Tell them.`),
  ].filter((note) => note !== false);
}

/** "Asha Nair downloaded the list on 14 February." */
export const takenWords = (
  { takenBy, takenAt }: Pick<TakenRoomingList, "takenBy" | "takenAt">,
  now: Date,
): string => `${takenBy.name} downloaded the list on ${formatNearDay(takenAt, now)}.`;
