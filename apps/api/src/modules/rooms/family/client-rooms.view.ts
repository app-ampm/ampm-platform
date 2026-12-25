import {
  fullestNight,
  type ClientHouseholdDetail,
  type ClientHouseholdRooms,
  type ClientRoomKind,
  type ClientRoomNumbers,
  type HomeWithoutRoom,
  type RoomOnBoard,
} from "@ampm/core";

import { guestsIn, listedRooms } from "../lists/listed-rooms.js";
import type { RoomBlockRow } from "../room-blocks.repository.js";
import { asSent } from "../room-blocks.view.js";

interface Hotel {
  readonly id: string;
  readonly name: string;
}

/** What a hotel holds, as far as counting it goes. */
const counted = (row: RoomBlockRow) => {
  const { id, name, maxOccupancy: sleeps } = row.category;
  return { ...asSent(row), hotelId: row.hotelId, category: { id, name, sleeps } };
};

/** Rooms the family may hear of: somebody is in them, or they are kept, and the hospitality team said yes. */
const givenOut = (
  rooms: readonly RoomOnBoard[],
): readonly Pick<RoomOnBoard, "hotelId" | "category">[] => [
  ...listedRooms(rooms).flatMap(({ id }) => rooms.filter((room) => room.id === id)),
  ...rooms.filter(({ status, keptFor }) => status === "confirmed" && keptFor !== null),
];

/** Each kind of room by its hotel, the main one first, with how many are held and given out. */
function kindsOf(
  hotels: readonly Hotel[],
  held: readonly ReturnType<typeof counted>[],
  given: ReturnType<typeof givenOut>,
): ClientRoomKind[] {
  return hotels.flatMap((hotel) => {
    const here = [...held, ...given].filter(({ hotelId }) => hotelId === hotel.id);
    const kinds = new Map(here.map(({ category: { id, name } }) => [id, name]));
    return [...kinds]
      .sort(([, one], [, other]) => one.localeCompare(other, "en"))
      .map(([id, name]) => ({
        hotel: hotel.name,
        name,
        held: fullestNight(held.filter(({ category }) => category.id === id)).rooms,
        given: given.filter(({ category }) => category.id === id).length,
      }));
  });
}

/**
 * A wedding's rooms in numbers, for its family. Those the hotel was only asked for are not counted as held, and
 * somebody whose room is not confirmed has none yet.
 */
export function toClientRoomNumbers({
  hotels,
  blocks,
  rooms,
  roomless,
}: {
  readonly hotels: readonly Hotel[];
  readonly blocks: readonly RoomBlockRow[];
  readonly rooms: readonly RoomOnBoard[];
  readonly roomless: readonly HomeWithoutRoom[];
}): ClientRoomNumbers {
  const held = blocks.filter(({ status }) => status !== "requested").map(counted);
  const given = givenOut(rooms);
  const listed = listedRooms(rooms);
  const sure = new Set(listed.map(({ id }) => id));
  const unsure = rooms
    .filter(({ id }) => !sure.has(id))
    .flatMap(({ people }) => people)
    .filter(({ standing }) => standing === "coming");
  const without = (isNo: boolean): number =>
    guestsIn(roomless.filter(({ needsRoom }) => (needsRoom === "no") === isNo));
  const inRooms = new Set(listed.flatMap(({ people }) => people.map(({ guestId }) => guestId)));
  const children = rooms
    .flatMap(({ people }) => people)
    .filter(({ guestId, ageBand }) => ageBand === "child" && inRooms.has(guestId));
  return {
    held: fullestNight(held).rooms,
    given: given.length,
    guests: inRooms.size,
    children: children.length,
    waiting: unsure.length + without(false),
    elsewhere: without(true),
    kinds: kindsOf(hotels, held, given),
  };
}

/** Where one household sleeps, by what each of it said and the rooms its people are in. */
export function toClientHouseholdRooms(
  { guests }: Pick<ClientHouseholdDetail, "guests">,
  rooms: readonly RoomOnBoard[],
  { hotels, isElsewhere }: { readonly hotels: readonly Hotel[]; readonly isElsewhere: boolean },
): ClientHouseholdRooms {
  const own = new Set(guests.map(({ id }) => id));
  const theirs = listedRooms(rooms)
    .map((room) => ({ ...room, people: room.people.filter(({ guestId }) => own.has(guestId)) }))
    .filter(({ people }) => people.length > 0);
  const placed = new Set(theirs.flatMap(({ people }) => people.map(({ guestId }) => guestId)));
  const coming = guests.filter(({ answers }) => answers.some(({ reply }) => reply === "coming"));
  const isPlaced = coming.every(({ id }) => placed.has(id));
  const hotelOf = new Map(rooms.map(({ id, hotelId }) => [id, hotelId]));
  return {
    standing:
      coming.length === 0 ? "nobody" : isPlaced ? "given" : isElsewhere ? "elsewhere" : "waiting",
    rooms: theirs.map(({ id, category, checkIn, checkOut, people }) => ({
      id,
      hotel: hotels.find((hotel) => hotel.id === hotelOf.get(id))?.name ?? "",
      kind: category.name,
      checkIn,
      checkOut,
      people: people.map(({ name }) => name),
    })),
  };
}
