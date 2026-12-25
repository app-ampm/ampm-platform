import { useState } from "react";

import { useAddGuest, useUpdateGuest } from "@ampm/api-client";
import { isAppError, type Guest, type Household } from "@ampm/core";

import { useFieldFocus } from "@/features/hotels-admin/use-field-focus";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkGuest,
  draftFromGuest,
  guestChanges,
  guestRequest,
  refusalsByPath,
  type Faults,
  type GuestDraft,
} from "./guest-form";
import { guestName } from "./guests.format";

export interface GuestFormTarget {
  readonly household: Pick<Household, "id" | "projectId">;
  /** The person being changed; null adds one. */
  readonly guest: Guest | null;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

const NONE: Faults = {};

/**
 * One person's sheet: its draft, its checks, and its save, which sends only what changed. A refusal the server names a
 * field for is shown on it.
 *
 *   const form = useGuestForm({ household, guest, isOpen, onClose });
 */
export function useGuestForm({ household, guest, isOpen, onClose }: GuestFormTarget) {
  const add = useAddGuest(household.projectId, household.id);
  const update = useUpdateGuest(household.projectId);
  const send = useSheetChange(onClose);
  const sheet = useSheetDraft(isOpen, guest, draftFromGuest);
  const { fieldRef, focusField } = useFieldFocus<string>();
  const [refusals, setRefusals] = useState(NONE);
  const { draft, showErrors, setShowErrors } = sheet;
  const isPending = add.isPending || update.isPending;
  const focusFirst = (faults: Faults): boolean => {
    const [first] = Object.keys(faults);
    if (first) focusField(first);
    return first !== undefined;
  };
  const isShown = (error: Error): boolean => {
    if (!isAppError(error) || error.code !== "validation_failed") return false;
    const placed = refusalsByPath(error.details ?? []);
    setRefusals(placed);
    return focusFirst(placed);
  };
  const submit = (): void => {
    if (isPending) return;
    const faults = checkGuest(draft);
    setShowErrors(true);
    if (focusFirst(faults)) return;
    const name = guestName(guestRequest(draft));
    const said = (words: string) => () => ({ title: `${name} ${words}`, tone: "success" }) as const;
    if (!guest) return send(add, guestRequest(draft), said("is on the list"), isShown);
    const body = guestChanges(draft, draftFromGuest(guest));
    if (Object.keys(body).length === 0) return onClose();
    send(update, { guestId: guest.id, body }, said("is saved"), isShown);
  };
  const patch = (next: Partial<GuestDraft>): void => {
    setRefusals(NONE);
    sheet.patch(next);
  };
  const errors = { ...refusals, ...(showErrors ? checkGuest(draft) : NONE) };
  return { draft, patch, errors, fieldRef, submit, isPending };
}
