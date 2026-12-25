import {
  nightsMeet,
  type RoomOnBoard,
  type RoomPerson,
  type RoomPersonStanding,
  type RoomUpdateRequest,
  type ShortNight,
  type Stay,
} from "@ampm/core";

import { isoDay, storedDay } from "../../../db/stored-times.js";
import { fullName } from "../../guests/guest-name.js";
import type { RoomData, RoomPlace, RoomRow } from "./rooming.repository.js";

/** A room as a request says it, whole. */
export type RoomSent = Required<RoomUpdateRequest>;

/** A row as it was sent, for a change to be laid over it. */
export const roomAsSent = (row: RoomRow): RoomSent => ({
  categoryId: row.category.id,
  checkIn: isoDay(row.checkInDate),
  checkOut: isoDay(row.checkOutDate),
  wing: row.wing,
  floor: row.floor,
  number: row.roomNumber,
  extraBeds: row.extraBeds,
  isStepFree: row.isStepFree,
  isApart: row.isApart,
  keptFor: row.keptFor,
  notes: row.notes,
});

export const roomToStore = (
  { categoryId, checkIn, checkOut, number, ...room }: RoomSent,
  hotelId: string,
): RoomData => ({
  ...room,
  hotelId,
  roomCategoryId: categoryId,
  roomNumber: number,
  checkInDate: storedDay(checkIn),
  checkOutDate: storedDay(checkOut),
});

type GuestInRoom = RoomRow["occupants"][number]["guest"];

/** Whether they still come, as far as the reader may know it. One who was asked to nothing yet may come. */
function standingOf(guest: GuestInRoom, readsAnswers: boolean): RoomPersonStanding | null {
  if (guest.deletedAt !== null) return "gone";
  if (!readsAnswers) return null;
  const answers = guest.attendance.map(({ status }) => status);
  if (answers.includes("attending")) return "coming";
  const isNo = answers.length > 0 && answers.every((status) => status === "not_attending");
  return isNo ? "not_coming" : "maybe";
}

const toPerson = (guest: GuestInRoom, readsAnswers: boolean): RoomPerson => ({
  guestId: guest.id,
  name: fullName(guest),
  ageBand: guest.ageBand,
  household: guest.household,
  standing: standingOf(guest, readsAnswers),
});

export function toRoomOnBoard(row: RoomRow, readsAnswers: boolean): RoomOnBoard {
  const { categoryId: _kind, ...sent } = roomAsSent(row);
  const { id, name, maxOccupancy: sleeps } = row.category;
  return {
    id: row.id,
    hotelId: row.hotelId,
    category: { id, name, sleeps },
    ...sent,
    status: row.status,
    people: row.occupants.map(({ guest }) => toPerson(guest, readsAnswers)),
  };
}

const byText = new Intl.Collator("en", { sensitivity: "base", numeric: true });
const lastWhenNone = (one: string | null, other: string | null): number =>
  one === null || other === null
    ? Number(one === null) - Number(other === null)
    : byText.compare(one, other);

/** The rooms as somebody walks past them: hotel by hotel, then by wing, floor and number, then by the first night. */
export function inBoardOrder(
  rooms: readonly RoomOnBoard[],
  hotelIds: readonly string[],
): RoomOnBoard[] {
  return [...rooms].sort(
    (one, other) =>
      hotelIds.indexOf(one.hotelId) - hotelIds.indexOf(other.hotelId) ||
      lastWhenNone(one.wing, other.wing) ||
      lastWhenNone(one.floor, other.floor) ||
      lastWhenNone(one.number, other.number) ||
      byText.compare(one.checkIn, other.checkIn) ||
      byText.compare(one.id, other.id),
  );
}

export const stayOf = ({ dates }: RoomPlace): Stay => ({
  checkIn: isoDay(dates.from),
  checkOut: isoDay(dates.to),
});

const isSameText = (one: string | null, other: string | null): boolean =>
  (one ?? "").toLowerCase() === (other ?? "").toLowerCase();

/** What tells a room from another of its hotel, for some nights. */
export interface NumberedRoom extends Stay {
  readonly hotelId: string;
  readonly wing: string | null;
  readonly number: string | null;
}

/** Whether two are the same room on the same night. One without a number is never taken for another. */
export const isSameRoom = (one: NumberedRoom, other: NumberedRoom): boolean =>
  one.number !== null &&
  other.number !== null &&
  one.hotelId === other.hotelId &&
  isSameText(one.number, other.number) &&
  isSameText(one.wing, other.wing) &&
  nightsMeet(one, other);

const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
const dayText = (day: string): string => DAY.format(storedDay(day));

/** Why a room does not go on the board: its hotel holds no more of them that night. */
export const noneLeftText = ({ night, held }: ShortNight): string =>
  held === 0
    ? `The hotel holds none of these rooms on ${dayText(night)}. Hold some first, or say that the room is booked apart.`
    : `All ${held} of these rooms held for ${dayText(night)} are on the board. Hold more, or say that the room is booked apart.`;

/** Why the hotel's rooms cannot become fewer: people have them. */
export const stillOnBoardText = ({ night, held, onBoard }: ShortNight): string =>
  `${onBoard} of these rooms are on the rooming board on ${dayText(night)}, and ${held} would be held. Take the others off the board first.`;
