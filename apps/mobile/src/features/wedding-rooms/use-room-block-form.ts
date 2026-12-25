import { useMemo } from "react";

import { useChangeRooms, useHoldRooms } from "@ampm/api-client";
import type { RoomBlock, WeddingProjectStaffView, WeddingRoomBlocks } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkRooms,
  draftFromBlock,
  kindChoices,
  kindsOf,
  ROOM_FIELD_ORDER,
  ROOM_LABELS,
  roomsBody,
  roomsChanges,
  wholeNumber,
  type RoomErrors,
} from "./room-block-form";
import { kindHint, roomsWords } from "./rooms.format";

export interface RoomBlockTarget {
  readonly wedding: WeddingProjectStaffView;
  readonly hotels: WeddingRoomBlocks["hotels"];
  /** The rooms to change, or "new" for more; null while the sheet is closed. */
  readonly target: RoomBlock | "new" | null;
  readonly onClose: () => void;
}

const NO_ERRORS: RoomErrors = {};

/**
 * The state, the checks and the save of rooms held at a hotel: an edit sends only what it changed, and one that changed
 * nothing closes the sheet.
 *
 *   const form = useRoomBlockForm({ wedding, hotels, target: "new", onClose });
 */
export function useRoomBlockForm({ wedding, hotels, target, onClose }: RoomBlockTarget) {
  const { id: projectId, dateFrom, dateTo } = wedding;
  const isOpen = target !== null;
  const opened = useAtOpening(isOpen, target);
  const block = opened === "new" ? null : opened;
  const source = useMemo(() => ({ block, dateFrom, dateTo }), [block, dateFrom, dateTo]);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, source, draftFromBlock);
  const hold = useHoldRooms(projectId);
  const update = useChangeRooms(projectId);
  const change = useSheetChange(onClose);
  const checks = useBlockedSave(ROOM_LABELS, ROOM_FIELD_ORDER);
  const errors = checkRooms(draft);
  const isPending = hold.isPending || update.isPending;
  const kind = kindsOf({ hotels }).find(({ id }) => id === draft.categoryId);
  const submit = (): void => {
    if (!isOpen || isPending) return;
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors)) return;
    const name = kind?.name ?? block?.category.name ?? "Rooms";
    const title = `${name}, ${roomsWords(wholeNumber(draft.rooms) ?? 0)}: saved`;
    const said = () => ({ title, tone: "success" }) as const;
    if (!block) return change(hold, roomsBody(draft), said);
    const changes = roomsChanges(draft, source);
    if (Object.keys(changes).length === 0) return onClose();
    change(update, { blockId: block.id, change: changes }, said);
  };
  return {
    block,
    draft,
    patch,
    kinds: kindChoices({ hotels }, block?.category),
    /** What AMPM's catalogue knows of the kind that is chosen. */
    hint: kind && kindHint(kind),
    errors: showErrors ? errors : NO_ERRORS,
    fieldRef: checks.fieldRef,
    isPending,
    submit,
  };
}

export type RoomBlockForm = ReturnType<typeof useRoomBlockForm>;
