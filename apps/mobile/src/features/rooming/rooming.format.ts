import {
  bedsIn,
  bedsNeeded,
  fullestNight,
  type HomesWithoutRoomPage,
  type HomeWithoutRoom,
  type RoomOnBoard,
  type RoomPerson,
  type WeddingRooming,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";
import type { Href } from "expo-router";

import { guestsWords } from "@/features/guests/guests.format";
import { roomsWords } from "@/features/wedding-rooms/rooms.format";

/* What the rooming board says of its rooms and its people (TW-55, D-383). Pure words, no fetching. */

/** The board, on one wedding. */
export const roomingHref = (projectId?: string): Href => ({
  pathname: "/guests/rooms",
  params: projectId ? { wedding: projectId } : {},
});

const joined = (parts: readonly (string | null | undefined)[]): string =>
  parts.filter(Boolean).join(", ");

/** "Room 211", or what it is while the hotel has not given it a number. */
export const roomName = ({ number, category }: Pick<RoomOnBoard, "number" | "category">): string =>
  number === null ? `${category.name}, no number yet` : `Room ${number}`;

/** The same inside a sentence: "room 211", "a Heritage Room without a number". */
export const inWords = ({ number, category }: Pick<RoomOnBoard, "number" | "category">): string =>
  number === null ? `a ${category.name} without a number` : `room ${number}`;

/** What kind it is and where it stands: "Lake-view suite, Lake wing, Second floor". */
export const placeWords = ({ category, wing, floor }: RoomOnBoard): string =>
  joined([category.name, wing, floor]);

/** Whether anybody has it, or it is kept for somebody. */
export const isGivenOut = ({ people, keptFor }: RoomOnBoard): boolean =>
  people.length > 0 || keptFor !== null;

/** How many of its beds are taken: "3 of 3", or how many people it has while nobody knows how many it sleeps. */
export function bedsWords(room: RoomOnBoard): string | null {
  if (room.keptFor !== null) return null;
  const needed = bedsNeeded(room.people);
  const beds = bedsIn({ sleeps: room.category.sleeps, extraBeds: room.extraBeds });
  if (beds !== null) return `${needed} of ${beds}`;
  return needed === 0 ? null : String(needed);
}

const firstName = (name: string): string => name.split(" ")[0] ?? name;

/**
 * Who is in it, short enough for its card.
 *
 * @example
 * whoWords(room); // "Rohan, Meera and Aarush", or "Kapoor family" when there are more
 */
export function whoWords(people: readonly RoomPerson[]): string {
  const [first] = people;
  if (!first) return "";
  if (people.length === 1) return first.name;
  if (people.length > 3) {
    const isOneHome = people.every(({ household }) => household.id === first.household.id);
    return isOneHome
      ? first.household.name
      : `${firstName(first.name)} and ${people.length - 1} more`;
  }
  const names = people.map(({ name }) => firstName(name));
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** The line under a room's number: who has it, whom it is kept for, or that it is empty. */
export function roomLine(room: RoomOnBoard): string {
  if (room.keptFor !== null) return `Kept for ${room.keptFor}`;
  if (room.people.length > 0) return whoWords(room.people);
  return room.isStepFree ? "Empty, step-free" : "Empty";
}

/** Those in a room who do not come any more. */
export const leaversOf = ({ people }: Pick<RoomOnBoard, "people">): readonly RoomPerson[] =>
  people.filter(({ standing }) => standing === "not_coming" || standing === "gone");

const LEFT = { not_coming: "is not coming", gone: "is off the guest list" } as const;

/** What the team has to put right in a room; null when all is well. */
export function roomFault(room: RoomOnBoard): string | null {
  const leavers = leaversOf(room);
  const [first] = leavers;
  const name = roomName(room);
  if (leavers.length > 1) return `${leavers.length} people in ${inWords(room)} are not coming.`;
  if (first) {
    const said = first.standing === "gone" ? LEFT.gone : LEFT.not_coming;
    return `${first.name} ${said} and still has ${inWords(room)}.`;
  }
  const beds = bedsIn({ sleeps: room.category.sleeps, extraBeds: room.extraBeds });
  const needed = bedsNeeded(room.people);
  if (beds === null || needed <= beds) return null;
  return `${name} has ${guestsWords(needed)} and ${beds === 1 ? "1 bed" : `${beds} beds`}.`;
}

/** How far a room has come, and how its chip looks. */
export function roomStatus({ status }: Pick<RoomOnBoard, "status">): {
  readonly label: string;
  readonly tone: StatusTone;
} {
  if (status === "confirmed") return { label: "Confirmed", tone: "success" };
  if (status === "checked_in") return { label: "They are here", tone: "info" };
  if (status === "checked_out") return { label: "They have left", tone: "neutral" };
  return { label: "To confirm", tone: "warning" };
}

/** A person's own line, once it matters: that they do not come, or have not said so. */
export function standingWords({ standing }: Pick<RoomPerson, "standing">): string | null {
  if (standing === "not_coming") return "Not coming";
  if (standing === "gone") return "Off the guest list";
  return standing === "maybe" ? "Has not said yes yet" : null;
}

/** A card, as a screen reader says it. */
export function roomSummary(room: RoomOnBoard): string {
  const beds = bedsWords(room);
  const taken = beds?.includes(" of ") ? `${beds} beds taken` : null;
  const status = isGivenOut(room) ? roomStatus(room).label : null;
  return [roomName(room), taken, roomLine(room), status, roomFault(room)]
    .filter(Boolean)
    .join(". ");
}

/** How many rooms there are to give out: those the hotels hold, with any that were booked apart. */
function roomsInAll({ held, rooms }: WeddingRooming): number {
  const kinds = held.map((each) => ({ ...each, roomsGivenBack: 0, category: { sleeps: null } }));
  const apart = rooms.filter(({ isApart }) => isApart).length;
  return Math.max(fullestNight(kinds).rooms + apart, rooms.length);
}

/**
 * Where the board stands, over the page.
 *
 * @example
 * boardStanding(board, counts); // "61 of 80 rooms given out. 38 guests have no room yet."
 */
export function boardStanding(
  board: WeddingRooming,
  counts: HomesWithoutRoomPage["counts"] | undefined,
): string {
  const all = roomsInAll(board);
  const given = board.rooms.filter(isGivenOut).length;
  const rooms = all === 0 ? "No rooms held yet." : `${given} of ${roomsWords(all)} given out.`;
  if (!counts) return rooms;
  if (counts.guests === 0) return `${rooms} Nobody is waiting for one.`;
  return `${rooms} ${guestsWords(counts.guests)} ${counts.guests === 1 ? "has" : "have"} no room yet.`;
}

/** One home, with how many of it have no room: "Rao family, 4". */
export const homeWords = ({ household, people }: HomeWithoutRoom): string =>
  people.length === 1 && people[0] ? people[0].name : `${household.name}, ${people.length}`;

/** What stands under a home: what it wishes, else whose home it is where only its person is named. */
export const homeLine = ({ household, people, wishes }: HomeWithoutRoom): string | null =>
  wishes ?? (people.length === 1 && people[0]?.name !== household.name ? household.name : null);
