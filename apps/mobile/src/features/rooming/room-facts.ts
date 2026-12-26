import type { HouseholdRooms, RoomNeed, RoomOnBoard } from "@ampm/core";

import type { FactRow } from "@/components/fact-rows";
import { stayLine } from "@/features/wedding-rooms/rooms.format";

import { deskWords } from "./room-desk.format";
import { placeWords, roomName, roomStatus } from "./rooming.format";

/* Where one household sleeps, on its own page and where a guest is found (TW-51, TW-50, D-383, D-391). */

export const NEED_WORDS: Readonly<Record<RoomNeed, string>> = {
  unknown: "They have not said",
  yes: "They need a room",
  no: "They sleep elsewhere",
};

/** For a household without a room: "No room yet. They need a room." */
export const noRoomWords = ({ needsRoom }: Pick<HouseholdRooms, "needsRoom">): string =>
  `No room yet. ${NEED_WORDS[needsRoom]}.`;

/** One room as a fact: which, how far it is, who sleeps in it, on which nights, and since when they are there. */
export const roomFact = (room: RoomOnBoard, now: Date): FactRow => ({
  key: room.id,
  label: `${roomName(room)}, ${roomStatus(room).label.toLowerCase()}`,
  value: room.people.map(({ name }) => name).join(", "),
  detail: [placeWords(room), stayLine(room), deskWords(room, now)].filter(Boolean).join(". "),
});
