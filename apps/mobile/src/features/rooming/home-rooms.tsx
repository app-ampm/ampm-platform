import { useState } from "react";

import { indiaDay, type RoomOnBoard } from "@ampm/core";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { useMinute } from "@/features/inbox/use-minute";

import { DeskButtons } from "./desk-buttons";
import { RoomCheckInSheet } from "./room-check-in-sheet";
import { roomFact } from "./room-facts";
import { useMayCheckIn } from "./use-may-check-in";

export interface HomeRoomsProps {
  readonly projectId: string;
  readonly rooms: readonly RoomOnBoard[];
  /** What else is said of where they stay, under the rooms. */
  readonly more?: readonly FactRow[] | undefined;
}

/**
 * The rooms one household sleeps in, on its page and where a guest is found: which each is, how far it has come, and at
 * the hotel's desk the way to check them in and out (D-423).
 *
 *   <HomeRooms projectId={projectId} rooms={stay.rooms} />
 */
export function HomeRooms({ projectId, rooms, more = [] }: HomeRoomsProps) {
  const [atDesk, setAtDesk] = useState<RoomOnBoard | null>(null);
  const mayCheckIn = useMayCheckIn(projectId);
  const now = useMinute();
  const today = indiaDay(now);
  const facts = rooms.map((room) => ({
    ...roomFact(room, now),
    below: mayCheckIn ? (
      <DeskButtons {...{ projectId, room, today }} onCheckIn={setAtDesk} />
    ) : undefined,
  }));
  return (
    <>
      <FactRows isStacked items={[...facts, ...more]} />
      {mayCheckIn ? (
        <RoomCheckInSheet projectId={projectId} room={atDesk} onClose={() => setAtDesk(null)} />
      ) : null}
    </>
  );
}
