import { useMemo } from "react";

import { useAddRooms, useChangeRoom } from "@ampm/api-client";
import type { RoomOnBoard, WeddingProjectSummary, WeddingRooming } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { kindChoices, kindsOf } from "@/features/wedding-rooms/room-block-form";
import { kindHint, roomsWords } from "@/features/wedding-rooms/rooms.format";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkRoom,
  draftFromRoom,
  nightsHeld,
  ROOM_FIELD_ORDER,
  ROOM_LABELS,
  roomChanges,
  roomsBody,
  type RoomErrors,
} from "./room-form";
import { roomName } from "./rooming.format";

export interface RoomFormTarget {
  readonly wedding: Pick<WeddingProjectSummary, "id" | "dateFrom" | "dateTo">;
  readonly board: WeddingRooming;
  /** The room to change, or "new" for more; null while the sheet is closed. */
  readonly target: RoomOnBoard | "new" | null;
  readonly onClose: () => void;
}

const NO_ERRORS: RoomErrors = {};
const good = (title: string) => () => ({ title, tone: "success" }) as const;

function hintOf(board: WeddingRooming, categoryId: string): string | undefined {
  const kind = kindsOf(board).find(({ id }) => id === categoryId);
  return kind && kindHint(kind);
}

/**
 * The state, the checks and the save of rooms on the board: new ones take the nights their hotel holds that kind for, an
 * edit sends only what it changed, and one that changed nothing closes the sheet.
 *
 *   const form = useRoomForm({ wedding, board, target: "new", onClose });
 */
export function useRoomForm({ wedding, board, target, onClose }: RoomFormTarget) {
  const { id: projectId, dateFrom, dateTo } = wedding;
  const isOpen = target !== null;
  const opened = useAtOpening(isOpen, target);
  const room = opened === "new" ? null : opened;
  const source = useMemo(() => ({ room, dateFrom, dateTo }), [room, dateFrom, dateTo]);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, source, draftFromRoom);
  const add = useAddRooms(projectId);
  const update = useChangeRoom(projectId);
  const change = useSheetChange(onClose);
  const checks = useBlockedSave(ROOM_LABELS, ROOM_FIELD_ORDER);
  const errors = checkRoom(draft, room);
  const isPending = add.isPending || update.isPending;
  const chooseKind = (categoryId: string): void =>
    patch({ categoryId, ...(room ? {} : nightsHeld(board.held, categoryId)) });
  const submit = (): void => {
    if (!isOpen || isPending) return;
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors)) return;
    if (!room) {
      const body = roomsBody(draft);
      return change(add, body, good(`${roomsWords(body.numbers.length)} on the board`));
    }
    const changes = roomChanges(draft, source);
    if (Object.keys(changes).length === 0) return onClose();
    change(update, { roomId: room.id, change: changes }, good(`${roomName(room)}: saved`));
  };
  return {
    room,
    draft,
    patch,
    chooseKind,
    kinds: kindChoices(board, room?.category),
    /** What AMPM's catalogue knows of the kind that is chosen. */
    hint: hintOf(board, draft.categoryId),
    errors: showErrors ? errors : NO_ERRORS,
    fieldRef: checks.fieldRef,
    isPending,
    submit,
  };
}

export type RoomForm = ReturnType<typeof useRoomForm>;
