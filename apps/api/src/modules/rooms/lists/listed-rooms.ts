import {
  uuid,
  type HotelRoomingList,
  type RoomingListChanges,
  type RoomOnBoard,
  type RoomPerson,
  type Stay,
} from "@ampm/core";
import { z } from "zod";

/** A room the hotel hears of, with whoever may still come. */
export interface ListedRoom extends Stay {
  readonly id: string;
  readonly category: { readonly id: string; readonly name: string };
  readonly isApart: boolean;
  /** Never empty, the one it is booked under first. */
  readonly people: readonly Pick<RoomPerson, "guestId" | "name">[];
}

/** The rooms of a list as they are kept: who is in which, by id and without a name (D-385). */
export const storedRooms = z.array(
  z.object({
    roomId: uuid,
    categoryId: uuid,
    checkIn: z.iso.date(),
    checkOut: z.iso.date(),
    guestIds: z.array(uuid),
  }),
);
export type StoredRooms = z.infer<typeof storedRooms>;

const byName = new Intl.Collator("en", { sensitivity: "base", numeric: true });

/** Whether they are put on a list for a hotel: somebody who said no, or is off the guest list, is not. */
const mayCome = ({ standing }: RoomPerson): boolean =>
  standing !== "not_coming" && standing !== "gone";

/** The hospitality team has said yes to it, or its guests are in it already. */
const isSure = ({ status }: RoomOnBoard): boolean =>
  status === "confirmed" || status === "checked_in" || status === "checked_out";

/**
 * The rooms of a hotel's list, by their kind and then by the name each is booked under: those that are confirmed, with
 * everybody in them who may still come. A room nobody is left in is not on it.
 */
export const listedRooms = (rooms: readonly RoomOnBoard[]): ListedRoom[] =>
  rooms
    .filter(isSure)
    .map(({ people, ...room }) => ({ ...room, people: people.filter(mayCome) }))
    .filter(({ people }) => people.length > 0)
    .sort(
      (one, other) =>
        byName.compare(one.category.name, other.category.name) ||
        byName.compare(one.people[0]?.name ?? "", other.people[0]?.name ?? "") ||
        byName.compare(one.id, other.id),
    );

/** What of the board is not on the list, for the team to look at before it goes out. */
export function leftOutOf(rooms: readonly RoomOnBoard[]): HotelRoomingList["leftOut"] {
  const sure = rooms.filter(isSure);
  return {
    unconfirmed: rooms.filter((room) => !isSure(room) && room.people.length > 0).length,
    kept: sure.filter(({ keptFor }) => keptFor !== null).length,
    leavers: sure.flatMap(({ people }) => people).filter((person) => !mayCome(person)).length,
  };
}

export const guestsIn = (rooms: readonly Pick<ListedRoom, "people">[]): number =>
  rooms.reduce((sum, { people }) => sum + people.length, 0);

export const asStored = (rooms: readonly ListedRoom[]): StoredRooms =>
  rooms.map(({ id, category, checkIn, checkOut, people }) => ({
    roomId: id,
    categoryId: category.id,
    checkIn,
    checkOut,
    guestIds: people.map(({ guestId }) => guestId).sort(),
  }));

/** What the hotel would read of a room, whatever order its people are in. */
const readOf = ({ roomId: _same, ...room }: StoredRooms[number]): string =>
  JSON.stringify([room.categoryId, room.checkIn, room.checkOut, [...room.guestIds].sort()]);

/**
 * How the rooms of now differ from a list that was taken.
 *
 * @example
 * changesBetween(given, now); // { added: 4, changed: 2, gone: 0 }
 */
export function changesBetween(before: StoredRooms, now: StoredRooms): RoomingListChanges {
  const then = new Map(before.map((room) => [room.roomId, readOf(room)]));
  const still = now.filter(({ roomId }) => then.has(roomId));
  return {
    added: now.length - still.length,
    changed: still.filter((room) => then.get(room.roomId) !== readOf(room)).length,
    gone: before.length - still.length,
  };
}

export const isAsItWas = ({ added, changed, gone }: RoomingListChanges): boolean =>
  added + changed + gone === 0;
