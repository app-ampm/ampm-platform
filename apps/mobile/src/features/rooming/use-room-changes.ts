import { useSetRoomPeople, useSetRoomStatus } from "@ampm/api-client";
import type { RoomOnBoard, RoomPerson } from "@ampm/core";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { inWords, roomName, whoWords } from "./rooming.format";

type Somebody = Pick<RoomPerson, "guestId" | "name">;

/** Those in a room, for a change of it: one who is off the guest list cannot be written down again, so they go. */
const staying = ({ people }: RoomOnBoard): string[] =>
  people.filter(({ standing }) => standing !== "gone").map(({ guestId }) => guestId);

const good = (title: string) => () => ({ title, tone: "success" }) as const;

/**
 * What the board does to a room from a press or a drop, each said in a toast; `onDone` closes the sheet it came from.
 *
 *   const { putIn, confirm, isPending } = useRoomChanges(projectId, close);
 */
export function useRoomChanges(projectId: string, onDone: () => void = () => undefined) {
  const people = useSetRoomPeople(projectId);
  const status = useSetRoomStatus(projectId);
  const send = useSheetChange(onDone);
  const isPending = people.isPending || status.isPending;
  return {
    isPending,
    isConfirming: status.isPending,
    /** `who` names them in the toast: a family, or somebody who moves out of another room. */
    putIn: (room: RoomOnBoard, added: readonly Somebody[], who: string, isMove = false): void => {
      if (isPending) return;
      const guestIds = [...staying(room), ...added.map(({ guestId }) => guestId)];
      send(people, { roomId: room.id, guestIds, isMove }, good(`${who}: in ${inWords(room)}`));
    },
    takeOut: (room: RoomOnBoard, leaving: readonly RoomPerson[]): void => {
      const [first] = leaving;
      if (isPending || !first) return;
      const out = new Set(leaving.map(({ guestId }) => guestId));
      const guestIds = staying(room).filter((id) => !out.has(id));
      const said =
        leaving.length === 1
          ? `${first.name} has no room now`
          : `${leaving.length} people are out of ${inWords(room)}`;
      send(people, { roomId: room.id, guestIds }, good(said));
    },
    confirm: (rooms: readonly RoomOnBoard[]): void => {
      const [first] = rooms;
      if (isPending || !first) return;
      const title = rooms.length === 1 ? roomName(first) : `${rooms.length} rooms`;
      const roomIds = rooms.map(({ id }) => id);
      send(status, { roomIds, status: "confirmed" }, good(`${title}: confirmed`));
    },
    takeOff: (room: RoomOnBoard): void => {
      if (isPending) return;
      const said = `${roomName(room)} is off the board`;
      send(status, { roomIds: [room.id], status: "cancelled" }, good(said));
    },
  };
}

/** What taking a room off the board costs, before somebody says yes to it. */
export const takeOffWords = ({ people, keptFor }: RoomOnBoard): string => {
  if (people.length > 0)
    return `${whoWords(people)} will have no room. The hotel hears it from you.`;
  return keptFor === null
    ? "Nobody is in it. You can add it again."
    : `It is kept for ${keptFor}. You can add it again.`;
};
