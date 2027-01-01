import { bedsIn, bedsNeeded, type RoomOnBoard, type WeddingRooming } from "@ampm/core";

import { roomsWords } from "@/features/wedding-rooms/rooms.format";

import { isGivenOut, placeWords, roomName } from "./rooming.format";

/* The rooms of the board by wing and floor, and those somebody can still go in (TW-55, D-383). Pure, no fetching. */

export interface RoomWing {
  readonly key: string;
  readonly label: string;
  readonly rooms: readonly RoomOnBoard[];
}

/** Things by what one says of them, in the order they come. */
function groupsOf<Item>(items: readonly Item[], keyOf: (item: Item) => string): [string, Item[]][] {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const key = keyOf(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups];
}

const NO_WING = "Other rooms";

/**
 * A tab for each wing, with its hotel's name where rooms are at more than one.
 *
 * @example
 * wingsOf(board).map(({ label }) => label); // ["Garden wing", "Lake wing", "Other rooms"]
 */
export function wingsOf({ hotels, rooms }: WeddingRooming): readonly RoomWing[] {
  const isOneHotel = new Set(rooms.map(({ hotelId }) => hotelId)).size <= 1;
  const nameOf = (hotelId: string) => hotels.find(({ id }) => id === hotelId)?.name ?? NO_WING;
  return groupsOf(rooms, ({ hotelId, wing }) => JSON.stringify([hotelId, wing])).flatMap(
    ([key, those]) => {
      const [first] = those;
      if (!first) return [];
      const hotel = isOneHotel ? null : nameOf(first.hotelId);
      const label = [first.wing, hotel].filter(Boolean).join(", ") || NO_WING;
      return [{ key, label, rooms: those }];
    },
  );
}

export interface RoomFloor {
  readonly key: string;
  /** None when no floor of the wing has a name. */
  readonly label: string | null;
  readonly rooms: readonly RoomOnBoard[];
}

export interface RoomKindGroup {
  readonly key: string;
  readonly label: string;
  /** How many sleep in one; null where nobody wrote it down. */
  readonly sleeps: number | null;
  readonly rooms: readonly RoomOnBoard[];
}

/**
 * The rooms of a wing by their kind (ARooming), in the order they come.
 *
 * @example
 * kindsOf(wing.rooms).map(({ label }) => label); // ["Heritage room", "Lake-view suite"]
 */
export const kindsOf = (rooms: readonly RoomOnBoard[]): readonly RoomKindGroup[] =>
  groupsOf(rooms, ({ category }) => category.id).flatMap(([key, those]) => {
    const [first] = those;
    if (!first) return [];
    return [{ key, label: first.category.name, sleeps: first.category.sleeps, rooms: those }];
  });

/** At the right of a kind: "5 rooms, sleeps 2". */
export const kindWords = ({ rooms, sleeps }: RoomKindGroup): string =>
  [roomsWords(rooms.length), sleeps === null ? null : `sleeps ${sleeps}`]
    .filter(Boolean)
    .join(", ");

const FLOORS = [
  "basement",
  "lower",
  "ground",
  "first",
  "second",
  "third",
  "fourth",
  "fifth",
  "sixth",
  "seventh",
  "eighth",
  "ninth",
  "tenth",
];
const GROUND = FLOORS.indexOf("ground");

/** How high a floor is, by its words or its number; one nobody can tell stands after the others. */
function heightOf(floor: string): number {
  const number = /\d+/.exec(floor)?.[0];
  if (number !== undefined) return GROUND + Number(number);
  const words = floor.toLowerCase().split(/\W+/);
  const height = FLOORS.findIndex((each) => words.includes(each));
  return height < 0 ? Number.MAX_SAFE_INTEGER : height;
}

/** The rooms of a wing floor by floor, the lowest first. */
export function floorsOf(rooms: readonly RoomOnBoard[]): readonly RoomFloor[] {
  const floors = groupsOf(rooms, ({ floor }) => floor ?? "").sort(
    ([one], [other]) => heightOf(one) - heightOf(other),
  );
  const isNamed = floors.some(([floor]) => floor !== "");
  return floors.map(([floor, those]) => ({
    key: floor,
    label: floor === "" ? (isNamed ? "Floor not written down" : null) : floor,
    rooms: those,
  }));
}

/** "22 of 30 full": how many of a wing's rooms somebody has. */
export const fullWords = (rooms: readonly RoomOnBoard[]): string =>
  `${rooms.filter(isGivenOut).length} of ${rooms.length} given out`;

type Sleeper = Parameters<typeof bedsNeeded>[0][number];

/** How many more a room takes; null while nobody knows how many it sleeps. */
export function bedsFree(room: RoomOnBoard): number | null {
  const beds = bedsIn({ sleeps: room.category.sleeps, extraBeds: room.extraBeds });
  return beds === null ? null : beds - bedsNeeded(room.people);
}

const isOpen = ({ status }: RoomOnBoard): boolean =>
  status === "requested" || status === "proposed" || status === "confirmed";

/**
 * The rooms with a bed for each of these people, those that fit them best first: an empty one before one with somebody
 * in it, and none that would leave more beds empty before one that leaves fewer.
 */
export function roomsFor(
  people: readonly Sleeper[],
  rooms: readonly RoomOnBoard[],
): readonly RoomOnBoard[] {
  const needed = bedsNeeded(people);
  const spare = (room: RoomOnBoard) => (bedsFree(room) ?? needed) - needed;
  return rooms
    .filter((room) => isOpen(room) && room.keptFor === null && spare(room) >= 0)
    .map((room, at) => ({ room, at }))
    .sort(
      (one, other) =>
        Number(one.room.people.length > 0) - Number(other.room.people.length > 0) ||
        spare(one.room) - spare(other.room) ||
        one.at - other.at,
    )
    .map(({ room }) => room);
}

/** A room, for whoever chooses one: "Room 212" over "Lake-view suite, Lake wing, 3 beds free, step-free". */
export function roomOption(room: RoomOnBoard) {
  const free = bedsFree(room);
  const parts = [
    placeWords(room),
    free === null ? null : `${free === 1 ? "1 bed" : `${free} beds`} free`,
    room.isStepFree ? "step-free" : null,
  ];
  return {
    value: room.id,
    label: roomName(room),
    description: parts.filter(Boolean).join(", "),
  };
}
