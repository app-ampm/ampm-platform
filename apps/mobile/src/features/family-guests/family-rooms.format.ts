import {
  listInWords,
  type ClientHouseholdRooms,
  type ClientHouseholdStanding,
  type ClientRoomKind,
  type ClientRoomNumbers,
} from "@ampm/core";

import type { FactRow } from "@/components/fact-rows";
import { peopleWords } from "@/features/guests/guests.format";
import { stayLine } from "@/features/wedding-rooms/rooms.format";

import { childrenAmong } from "./family-guests.format";
import type { HouseholdRow, HouseholdStanding } from "./household-part";

/* The words of where a wedding's guests sleep, as its own family reads them (CP-31, CP-32, D-385). No fetching. */

const roomsWords = (count: number): string => (count === 1 ? "1 room" : `${count} rooms`);

/** Whether there is anything to say of the rooms yet: some are held, or some are given out. */
export const hasRooms = ({ held, given }: Pick<ClientRoomNumbers, "held" | "given">): boolean =>
  held + given > 0;

/**
 * How far the rooms are.
 *
 * @example
 * roomsLine({ held: 120, given: 96, guests: 231, children: 12, … });
 * // "96 of 120 given out, to 231 people. 12 of them are children."
 */
export function roomsLine({
  held,
  given,
  guests,
  children,
}: Pick<ClientRoomNumbers, "held" | "given" | "guests" | "children">): string {
  if (given === 0) return `${roomsWords(held)} held for your guests. None is given out yet.`;
  // More than were held where some were booked room by room.
  const out = given > held ? `${roomsWords(given)} given out` : `${given} of ${held} given out`;
  const small = childrenAmong(children);
  return [guests === 0 ? `${out}.` : `${out}, to ${peopleWords(guests)}.`, small && `${small}.`]
    .filter(Boolean)
    .join(" ");
}

/** Who is not in a room: those AMPM still finds one for, and those who need none. */
export function roomlessLines({
  waiting,
  elsewhere,
}: Pick<ClientRoomNumbers, "waiting" | "elsewhere">): readonly string[] {
  return [
    waiting > 0
      ? `${peopleWords(waiting)} ${waiting === 1 ? "has" : "have"} no room yet. Our hospitality team is on it.`
      : null,
    elsewhere > 0
      ? `${peopleWords(elsewhere)} ${elsewhere === 1 ? "sleeps" : "sleep"} somewhere else.`
      : null,
  ].filter((line) => line !== null);
}

const givenOut = ({ held, given }: ClientRoomKind): string => {
  if (held === 0) return `${given} given out`;
  return given === 0 ? `None yet, ${held} held` : `${given} of ${held} given out`;
};

/** Each kind of room with how many of it are given out: "40 of 60". Its hotel stands with it where there are more. */
export function kindRows(kinds: readonly ClientRoomKind[]): readonly FactRow[] {
  const isOneHotel = new Set(kinds.map(({ hotel }) => hotel)).size === 1;
  return kinds.map((kind) => ({
    key: `${kind.hotel}-${kind.name}`,
    label: kind.name,
    value: givenOut(kind),
    detail: isOneHotel ? undefined : kind.hotel,
  }));
}

/** Whether a household has where to sleep; nothing for one of whom nobody comes. */
export const ROOM_STANDINGS: Readonly<Record<ClientHouseholdStanding, HouseholdStanding | null>> = {
  given: { label: "They have a room", tone: "success" },
  // AMPM finds them one: nobody waits for the family here.
  waiting: { label: "No room yet", tone: "neutral" },
  elsewhere: { label: "They sleep somewhere else", tone: "neutral" },
  nobody: null,
};

/** Each room of a household: its kind and hotel, who is in it, and their nights. */
export const householdRoomRows = (rooms: ClientHouseholdRooms["rooms"]): readonly HouseholdRow[] =>
  rooms.map(({ id, kind, hotel, people, ...stay }) => ({
    key: id,
    title: `${kind}, ${hotel}`,
    line: [listInWords(people), stayLine(stay)].filter(Boolean).join(". "),
  }));
