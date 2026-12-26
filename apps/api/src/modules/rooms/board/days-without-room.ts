import { hasLeft, type DayWithoutRoom, type RoomOnBoard } from "@ampm/core";

import type { Journey } from "./rooming.repository.js";

/** Whether they come before their first room is theirs, or go home after the last one was. */
function missed({ direction, day }: Journey, theirs: readonly RoomOnBoard[]) {
  const isArrival = direction === "arrival";
  const [first, ...others] = theirs;
  if (!first) return null;
  const room = isArrival
    ? others.reduce((one, other) => (other.checkIn < one.checkIn ? other : one), first)
    : others.reduce((one, other) => (other.checkOut > one.checkOut ? other : one), first);
  if (isArrival ? day >= room.checkIn : day <= room.checkOut) return null;
  return { roomId: room.id, end: isArrival ? "comes_before" : "leaves_after" } as const;
}

/**
 * Who comes before the first of their nights, or goes home after the last, the earliest day first (D-396). Whoever has no
 * room, or does not come any more, is said elsewhere on the board.
 *
 * @example
 * daysWithoutRoom(rooms, [{ guestId, direction: "arrival", day: "2027-02-11" }]); // their room starts on the 12th
 */
export function daysWithoutRoom(
  rooms: readonly RoomOnBoard[],
  journeys: readonly Journey[],
): DayWithoutRoom[] {
  const roomsOf = new Map<string, RoomOnBoard[]>();
  for (const room of rooms) {
    for (const person of room.people) {
      if (hasLeft(person)) continue;
      roomsOf.set(person.guestId, [...(roomsOf.get(person.guestId) ?? []), room]);
    }
  }
  return journeys
    .flatMap((journey) => {
      const { guestId, day } = journey;
      const found = missed(journey, roomsOf.get(guestId) ?? []);
      return found ? [{ ...found, guestId, day }] : [];
    })
    .sort((one, other) => one.day.localeCompare(other.day));
}
