import { useHouseholdRooms } from "@ampm/api-client";
import { indiaDay, type HouseholdRooms, type RoomOnBoard } from "@ampm/core";

import type { FactRow } from "@/components/fact-rows";
import { useMinute } from "@/features/inbox/use-minute";

import { DeskButtons } from "./desk-buttons";
import { deskWords } from "./room-desk.format";
import { roomName } from "./rooming.format";
import { useMayCheckIn } from "./use-may-check-in";

/** Those of one household who come or go together. */
export interface DeskParty {
  readonly householdId: string;
  readonly guestIds: readonly string[];
}

/** The rooms of these people, of all their household has. */
const theirs = ({ rooms }: HouseholdRooms, { guestIds }: DeskParty): readonly RoomOnBoard[] =>
  rooms.filter(({ people }) => people.some(({ guestId }) => guestIds.includes(guestId)));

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
 * Where people sleep, for whoever checks them in and out at the hotel (D-423): each of their rooms as it stands now, with
 * what the desk does next. Null for anybody else, and until it is read: then what the day's own list says is shown.
 *
 *   const rooms = useDeskRooms(projectId, party, onCheckIn);
 */
export function useDeskRooms(
  projectId: string,
  party: DeskParty | null,
  onCheckIn: (room: RoomOnBoard) => void,
): readonly FactRow[] | null {
  const now = useMinute();
  const mayCheckIn = useMayCheckIn(projectId);
  const { data } = useHouseholdRooms(projectId, party?.householdId ?? "", {
    enabled: mayCheckIn && party !== null,
  });
  if (!data || !party || !mayCheckIn) return null;
  const rooms = theirs(data, party);
  if (rooms.length === 0) return null;
  return rooms.map((room) => ({
    key: `room-${room.id}`,
    label: "Room",
    value: roomName(room),
    detail: lineOf(room, data, now),
    below: <DeskButtons {...{ projectId, room, onCheckIn }} today={indiaDay(now)} />,
  }));
}
