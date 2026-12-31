import {
  capitalised,
  countWord,
  figureText,
  ROOM_FIELDS_COPY,
  roomUnitsText,
  type HotelDetailView,
  type HotelRoomClientView,
} from "@ampm/core";

import { roomTotals, sleepsInAll } from "./hotel-answers.format";
import { publishedArea } from "./hotel-detail.format";
import { facilitiesLine, roomsLabel } from "./hotels.format";

/*
 * A hotel's rooms as its page counts them (AHotel's "80 rooms, sleeping 200"). No fetching, no rules.
 */

/** "80 rooms, sleeping 200", "80 rooms", or only "Rooms" where the hotel gave no number. */
export function roomsTitle(hotel: Pick<HotelDetailView, "rooms" | "totalRooms">): string {
  const { rooms, sleeps } = roomTotals(hotel);
  if (rooms === null) return "Rooms";
  return sleeps === null
    ? roomsLabel(rooms)
    : `${roomsLabel(rooms)}, sleeping ${figureText(sleeps)}`;
}

/** The most squares a row of the table has room for: five lines of twelve. */
const MOST_SQUARES = 60;
const STEPS = [1, 5, 10, 20, 50] as const;

/** How many rooms one square stands for, the same for every category. */
export function roomsPerSquare(rooms: readonly HotelRoomClientView[]): number {
  const most = Math.max(0, ...rooms.map(({ roomCount }) => roomCount ?? 0));
  return STEPS.find((step) => most / step <= MOST_SQUARES) ?? Math.ceil(most / MOST_SQUARES);
}

/** "Each square is one room.", under the title and beside the squares. */
export const squareText = (perSquare: number): string =>
  perSquare === 1 ? "Each square is one room." : `Each square is ${countWord(perSquare)} rooms.`;

/** "2 each, 96 in all"; null when the hotel has not said. */
export function sleepsText(room: HotelRoomClientView): string | null {
  if (room.maxOccupancy === null) return null;
  const inAll = sleepsInAll(room);
  const each = `${figureText(room.maxOccupancy)} each`;
  return inAll === null ? each : `${each}, ${figureText(inAll)} in all`;
}

/** Its figures and their units stay together where a narrow column breaks the line. */
export const roomSize = (room: HotelRoomClientView): string | null =>
  publishedArea(room.sizeSqm, room.sizeSqft)?.replace(/ (?=sq|ft|m²)/gu, "\u00A0") ?? null;

/** What a category is where that is not simply a room: "Villa", "Suite". */
const unitText = ({ unitType }: HotelRoomClientView): string | null =>
  unitType === null || unitType === "room" ? null : ROOM_FIELDS_COPY.unitTypes[unitType];

/** What the hotel said of a category beside its numbers, a line each. */
export function roomMoreLines(room: HotelRoomClientView): string[] {
  return [unitText(room), room.description, facilitiesLine(room.facilities)].filter(
    (line): line is string => Boolean(line),
  );
}

/** "48 rooms", "4 villas"; null when the hotel has not said. */
export const roomCountText = (room: HotelRoomClientView): string | null =>
  roomUnitsText(room.roomCount, room.unitType);

/** On a phone, in one line: "Sleeps 2 each. 410 sq ft (38 m²), courtyard, twin or king." */
export function roomFactsLine(room: HotelRoomClientView): string {
  const facts = [roomSize(room), room.viewLabel, room.bedConfiguration].filter(Boolean).join(", ");
  return [
    room.maxOccupancy === null ? null : `Each sleeps ${figureText(room.maxOccupancy)}.`,
    facts ? `${capitalised(facts)}.` : null,
  ]
    .filter(Boolean)
    .join(" ");
}
