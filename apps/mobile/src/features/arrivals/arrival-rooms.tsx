import { useHouseholdRooms } from "@ampm/api-client";
import { indiaDay, type HouseholdRooms, type RoomOnBoard } from "@ampm/core";

import type { FactRow } from "@/components/fact-rows";
import { useMinute } from "@/features/inbox/use-minute";
import { DeskButtons } from "@/features/rooming/desk-buttons";
import { deskWords } from "@/features/rooming/room-desk.format";
import { roomName } from "@/features/rooming/rooming.format";
import { useMayCheckIn } from "@/features/rooming/use-may-check-in";

import type { Arriving } from "./arriving";

/** The rooms of those who are on this journey, of all their household has. */
function theirs(rooms: HouseholdRooms, { journey }: Arriving): readonly RoomOnBoard[] {
  const coming = new Set(journey.people.map(({ guestId }) => guestId));
  return rooms.rooms.filter(({ people }) => people.some(({ guestId }) => coming.has(guestId)));
}

/** What stands under a room's name: its kind and hotel, and how far it is. */
function lineOf(room: RoomOnBoard, { hotels }: HouseholdRooms, now: Date): string {
  const isUnconfirmed = room.status === "proposed" || room.status === "requested";
  return [
    room.number && room.category.name,
    hotels.find(({ id }) => id === room.hotelId)?.name,
    isUnconfirmed ? "Not confirmed yet" : deskWords(room, now),
  ]
    .filter(Boolean)
    .join(". ");
}

/**
 * Where a household that comes sleeps, for whoever checks it in at the hotel (D-423): each of its rooms as it stands now,
 * with what the desk does next. Null for anybody else, and until it is read: then what the day's list says is shown.
 *
 *   const rooms = useArrivalRooms(projectId, arriving, onCheckIn);
 */
export function useArrivalRooms(
  projectId: string,
  arriving: Arriving | null,
  onCheckIn: (room: RoomOnBoard) => void,
): readonly FactRow[] | null {
  const now = useMinute();
  const mayCheckIn = useMayCheckIn(projectId);
  const home = arriving?.journey.household.id ?? "";
  const { data } = useHouseholdRooms(projectId, home, {
    enabled: mayCheckIn && arriving !== null,
  });
  if (!data || !arriving || !mayCheckIn) return null;
  const rooms = theirs(data, arriving);
  if (rooms.length === 0) return null;
  return rooms.map((room) => ({
    key: `room-${room.id}`,
    label: "Room",
    value: roomName(room),
    detail: lineOf(room, data, now),
    below: <DeskButtons {...{ projectId, room, onCheckIn }} today={indiaDay(now)} />,
  }));
}
