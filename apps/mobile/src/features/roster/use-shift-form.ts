import { useState } from "react";

import { useAddShift, useChangeShift, useMoveShift } from "@ampm/api-client";
import type { Shift, WeddingRoster } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  draftFromShift,
  SHIFT_FIELD_ORDER,
  SHIFT_LABELS,
  shiftBody,
  shiftEdits,
  shiftErrors,
  shiftOf,
  typedShift,
  type ShiftDraft,
  type ShiftErrors,
  type ShiftTarget,
} from "./roster-form";
import { isStanding } from "./roster.format";
import { warningOf } from "./roster-warnings";

export interface RosterShiftProps {
  readonly projectId: string;
  readonly roster: WeddingRoster;
  /** Null while the sheet is closed. */
  readonly target: ShiftTarget | null;
  readonly onClose: () => void;
}

const NO_ERRORS: Partial<ShiftErrors> = {};

/** Another function brings its own day along, unless the day was one of its own already. */
function withPlace(roster: WeddingRoster, draft: ShiftDraft, place: string): Partial<ShiftDraft> {
  const dayOf = (id: string) => roster.functions.find((fn) => fn.id === id)?.functionDate;
  const isOwnDay = draft.day !== "" && draft.day !== dayOf(draft.place);
  const day = dayOf(place);
  return day === undefined || isOwnDay ? { place } : { place, day };
}

/** Taking somebody off a shift and putting them back, which their sheet asks in place of its form. */
function useOffAndBack(projectId: string, shift: Shift | null, onClose: () => void) {
  const move = useMoveShift(projectId);
  const change = useSheetChange(onClose);
  const to = (status: "cancelled" | "planned", title: string): void => {
    if (!shift || move.isPending) return;
    const given = { shiftId: shift.id, move: { status, version: shift.version } };
    change(move, given, () => ({ title, tone: "success" }));
  };
  const name = shift?.person.name ?? "";
  return {
    isMoving: move.isPending,
    takeOff: () => to("cancelled", `${name} is off this shift`),
    putBack: () => to("planned", `${name} is on it again`),
  };
}

/** Which part of the sheet is open: its form, the question before somebody is taken off, or that they are. */
export type ShiftStep = "form" | "ask" | "off";

function useStep(isOpen: boolean, shift: Shift | null) {
  const [asked, setAsked] = useState<string | null>(null);
  if (!isOpen && asked !== null) setAsked(null);
  const isAsked = shift !== null && asked === shift.id;
  const step: ShiftStep = shift && !isStanding(shift) ? "off" : isAsked ? "ask" : "form";
  return { step, ask: () => setAsked(shift?.id ?? null), keep: () => setAsked(null) };
}

/**
 * The state, the rules and the save of a shift's sheet: a change sends only what it changed, one that changed nothing closes
 * the sheet, and what is wrong with the times is said while they are typed.
 *
 *   const form = useShiftForm({ projectId, roster, target, onClose });
 */
export function useShiftForm({ projectId, roster, target, onClose }: RosterShiftProps) {
  const isOpen = target !== null;
  const opened = useAtOpening(isOpen, target);
  const shift = shiftOf(opened);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, opened, draftFromShift);
  const add = useAddShift(projectId);
  const update = useChangeShift(projectId);
  const change = useSheetChange(onClose);
  const checks = useBlockedSave(SHIFT_LABELS, SHIFT_FIELD_ORDER);
  const errors = shiftErrors(draft);
  const isPending = add.isPending || update.isPending;
  const submit = (): void => {
    if (!opened || isPending) return;
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors)) return;
    const said = (title: string) => () => ({ title, tone: "success" }) as const;
    if (!shift) return change(add, shiftBody(draft), said("On the roster"));
    const changes = shiftEdits(draft, draftFromShift(opened));
    if (Object.keys(changes).length === 0) return onClose();
    change(update, { shiftId: shift.id, change: changes }, said("The shift is saved"));
  };
  return {
    shift,
    draft,
    patch,
    choosePlace: (place: string) => patch(withPlace(roster, draft, place)),
    warning: hasErrors(errors) ? null : warningOf(roster, typedShift(draft, shift, roster.people)),
    errors: showErrors ? errors : NO_ERRORS,
    fieldRef: checks.fieldRef,
    isPending,
    submit,
    ...useStep(isOpen, shift),
    ...useOffAndBack(projectId, shift, onClose),
  };
}

export type ShiftForm = ReturnType<typeof useShiftForm>;
