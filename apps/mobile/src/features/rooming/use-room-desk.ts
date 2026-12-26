import { useState } from "react";

import { useMoveRoomAtDesk } from "@ampm/api-client";
import { isAppError, type RoomOnBoard } from "@ampm/core";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { deskDone, type DeskMove } from "./room-desk.format";

const STAY = (): void => undefined;

/**
 * What the hotel's desk does with a room, each said in a toast (D-423); `onDone` closes the sheet it came from. What the
 * server says of the number stands in `numberFault`, for the field.
 *
 *   const { move, isPending } = useRoomDesk(projectId);
 *   move(room, TAKES_KEY);
 */
export function useRoomDesk(projectId: string, onDone: () => void = STAY) {
  const desk = useMoveRoomAtDesk(projectId);
  const send = useSheetChange(onDone);
  const [numberFault, setNumberFault] = useState<string>();
  const isShown = (error: Error): boolean => {
    const [fault] = isAppError(error) ? (error.details ?? []) : [];
    setNumberFault(fault?.message);
    return fault !== undefined;
  };
  const move = (room: RoomOnBoard, to: DeskMove, number?: string | null): void => {
    if (desk.isPending) return;
    setNumberFault(undefined);
    const given = { roomId: room.id, ...to, ...(number === undefined ? {} : { number }) };
    const said = ({ rooms }: { readonly rooms: readonly RoomOnBoard[] }) => ({
      title: deskDone(rooms.find(({ id }) => id === room.id) ?? room, to),
      tone: "success" as const,
    });
    send(desk, given, said, isShown);
  };
  return { move, numberFault, isPending: desk.isPending };
}
