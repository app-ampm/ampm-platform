import type {
  ClientHouseholdRooms,
  ClientHouseholdStanding,
  ClientRoomKind,
  ClientRoomNumbers,
} from "@ampm/core";
import type { IconName, SharePart, StatusTone } from "@ampm/ui";

import type { FactRow } from "@/components/fact-rows";
import { peopleWords } from "@/features/guests/guests.format";
import { stayLine } from "@/features/wedding-rooms/rooms.format";

import { childrenWords } from "./family-guests.format";

/* The words of where a wedding's guests sleep, as its own family reads them (CP-31, CP-32, D-385). No fetching. */

const roomsWords = (count: number): string => (count === 1 ? "1 room" : `${count} rooms`);

/** Whether there is anything to say of the rooms yet: some are held, or some are given out. */
export const hasRooms = ({ held, given }: Pick<ClientRoomNumbers, "held" | "given">): boolean =>
  held + given > 0;

/** The rooms held for the wedding, by whether somebody has them. One bar of a single part says nothing. */
export function roomParts({
  held,
  given,
}: Pick<ClientRoomNumbers, "held" | "given">): readonly SharePart[] {
  const left = Math.max(0, held - given);
  if (given === 0 || left === 0) return [];
  return [
    {
      key: "given",
      value: given,
      tone: "highlight",
      label: `${given} given out`,
      spoken: `${roomsWords(given)} given out`,
    },
    {
      key: "left",
      value: left,
      tone: "empty",
      label: `${left} left`,
      spoken: `${roomsWords(left)} left`,
    },
  ];
}

/**
 * How far the rooms are.
 *
 * @example
 * roomsLine({ held: 120, given: 96, guests: 231, children: 12, … });
 * // "96 rooms are given out, for 231 people. 12 children are among them."
 */
export function roomsLine({
  held,
  given,
  guests,
  children,
}: Pick<ClientRoomNumbers, "held" | "given" | "guests" | "children">): string {
  if (given === 0) return `${roomsWords(held)} held for your guests. None is given out yet.`;
  const out = `${roomsWords(given)} ${given === 1 ? "is" : "are"} given out`;
  const small = childrenWords(children);
  return [
    guests === 0 ? `${out}.` : `${out}, for ${peopleWords(guests)}.`,
    small && `${small} ${children === 1 ? "is" : "are"} among them.`,
  ]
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

/** Each kind of room with how many of it are given out: "40 of 60". Its hotel stands with it where there are more. */
export function kindRows(kinds: readonly ClientRoomKind[]): readonly FactRow[] {
  const isOneHotel = new Set(kinds.map(({ hotel }) => hotel)).size === 1;
  return kinds.map(({ hotel, name, held, given }) => ({
    key: `${hotel}-${name}`,
    label: name,
    value: held > 0 ? `${given} of ${held} given out` : `${given} given out`,
    detail: isOneHotel ? undefined : hotel,
  }));
}

interface RoomStanding {
  readonly label: string;
  readonly tone: StatusTone;
  readonly icon: IconName;
}

/** Whether a household has where to sleep; nothing for one of whom nobody comes. */
export const ROOM_STANDINGS: Readonly<Record<ClientHouseholdStanding, RoomStanding | null>> = {
  given: { label: "They have a room", tone: "success", icon: "check" },
  waiting: { label: "No room yet", tone: "warning", icon: "clock" },
  elsewhere: { label: "They sleep somewhere else", tone: "neutral", icon: "home" },
  nobody: null,
};

/** Each room of a household: its kind and hotel, who is in it, and their nights. */
export const householdRoomRows = (rooms: ClientHouseholdRooms["rooms"]): readonly FactRow[] =>
  rooms.map(({ id, kind, hotel, people, ...stay }) => ({
    key: id,
    label: `${kind}, ${hotel}`,
    value: people.join(", "),
    detail: stayLine(stay),
  }));
