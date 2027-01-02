import { useState } from "react";

import { useCreateHotel, useStaffDestinations, useUpdateHotel } from "@ampm/api-client";
import {
  failureWords,
  isAppError,
  type HotelStaffDetail,
  type HotelStaffListItem,
} from "@ampm/core";
import { useToast, type ToastOptions } from "@ampm/ui";

import type { ProfileFieldsProps, ProfilePatch } from "./hotel-profile.bindings";
import {
  blockedSaveToast,
  errorsOnShow,
  firstInvalidField,
  placeServerErrors,
  withoutEdited,
  type ProfileFieldErrors,
  type ProfileFieldKey,
} from "./hotel-profile.errors";
import {
  draftFromHotel,
  hasInternalNotes,
  hotelUpdateBody,
  saveBody,
  validateDraft,
  type HotelProfileDraft,
} from "./hotel-profile.form";
import { isDraftChanged, rebaseDraft } from "./hotel-profile-draft";
import { useFieldFocus } from "./use-field-focus";
import { useHotelProfilePermissions } from "./use-hotel-profile-permissions";

/**
 * Whether this person edits the internal rating and notes here: they may set them, and, editing, the
 * hotel carries them (only a reader of them gets them). Otherwise the fields stay out of the form and
 * of the body, so a save leaves them as they are (D-171).
 */
function useNotesEditable(hotel: HotelStaffListItem | null): boolean {
  const { canEditNotes } = useHotelProfilePermissions();
  return canEditNotes && (hotel === null || hasInternalNotes(hotel));
}

/**
 * The chosen destination's country, for the PIN rule: read from the destination list the picker loads
 * (one request). Null while unknown, and the server then decides.
 */
function useDestinationCountry(destinationId: string): string | null {
  const destinations = useStaffDestinations();
  return destinations.data?.find((item) => item.id === destinationId)?.country ?? null;
}

/** The toast for a save that failed for any other reason than fields the form can show. */
function failedSaveToast(error: unknown): ToastOptions {
  return { title: failureWords(error, "Could not save the hotel"), tone: "danger" };
}

/** Where a refused save's field errors go: on show under their fields, and focus to the first. */
interface RefusedFields {
  readonly show: (errors: ProfileFieldErrors) => void;
  readonly focus: (key: ProfileFieldKey) => void;
}

/** What follows a save: the hotel it saved. */
type OnSaved = (hotelId: string) => void;

/**
 * What a save does once it lands or fails: a toast, and the page goes on. A save the server refuses as
 * invalid puts each error under the field its path names, focuses the first and names it in the toast,
 * as a blocked save does, even when the refusal also names something the form has no field for; a refusal
 * that marks no field, and any other failure, keeps the plain toast.
 */
function useSaveOutcome(isEdit: boolean, refused: RefusedFields) {
  const toast = useToast();
  return (onSaved: OnSaved) => ({
    onSuccess: (saved: HotelStaffDetail): void => {
      toast.show({ title: isEdit ? "Hotel saved" : "Hotel added", tone: "success" });
      onSaved(saved.id);
    },
    onError: (error: unknown): void => {
      if (!isAppError(error) || error.code !== "validation_failed") {
        toast.show(failedSaveToast(error));
        return;
      }
      const fields = placeServerErrors(error.details ?? []);
      const first = firstInvalidField(fields);
      refused.show(fields);
      toast.show(first ? blockedSaveToast(first, fields[first] ?? "") : failedSaveToast(error));
      if (first) refused.focus(first);
    },
  });
}

/**
 * The draft and the errors a save left on it: whether the checks' errors are on show, and the fields the
 * server refused. Editing a field drops its refusal until the next save. A newer copy of the hotel (the
 * page reads it again on its own) never touches what was typed.
 */
function useProfileDraft(hotel: HotelStaffListItem | null) {
  const [draft, setDraft] = useState<HotelProfileDraft>(() => draftFromHotel(hotel));
  const [opened, setOpened] = useState(hotel);
  const [showErrors, setShowErrors] = useState(false);
  const [refused, setRefused] = useState<ProfileFieldErrors>({});
  if (hotel !== opened) {
    setOpened(hotel);
    setDraft(rebaseDraft(draft, draftFromHotel(opened), draftFromHotel(hotel)));
  }
  const patch: ProfilePatch = (next) => {
    setDraft((prev) => ({ ...prev, ...next }));
    setRefused((prev) => withoutEdited(prev, Object.keys(next)));
  };
  return { draft, patch, showErrors, setShowErrors, refused, setRefused };
}

export interface HotelProfileForm {
  /** What every part of the form takes: the draft, its setter, its errors on show and its refs. */
  readonly fields: ProfileFieldsProps;
  /** Whether the internal rating and notes are part of this form. */
  readonly notesEditable: boolean;
  /** Whether leaving now would lose something. */
  readonly isChanged: boolean;
  readonly isSaving: boolean;
  /** Whether the draft can be saved: if not, its errors go on show and the first takes the focus. */
  readonly check: () => boolean;
  /** Checks and saves; `onSaved` runs once the hotel is saved, at once when nothing changed. */
  readonly save: (onSaved: OnSaved) => void;
}

/**
 * The hotel form's state, checks and save, kept out of the page so each stays small. A blocked save
 * shows every error, names the first in a toast (announced) and focuses it, since it may sit in a card
 * far below; a save the server refuses on the form's fields does the same with the server's errors. An
 * edit sends only what it changed, and one that changed nothing sends no request.
 *
 *   const form = useHotelProfileForm(hotel); // null to add one
 *   form.save((hotelId) => router.replace(hotelHref(hotelId)));
 */
export function useHotelProfileForm(hotel: HotelStaffListItem | null): HotelProfileForm {
  const toast = useToast();
  const create = useCreateHotel();
  const update = useUpdateHotel();
  const notesEditable = useNotesEditable(hotel);
  const focus = useFieldFocus<ProfileFieldKey>();
  const { draft, patch, showErrors, setShowErrors, refused, setRefused } = useProfileDraft(hotel);
  const outcome = useSaveOutcome(hotel !== null, { show: setRefused, focus: focus.focusField });
  const country = useDestinationCountry(draft.destinationId);
  const isSaving = create.isPending || update.isPending;
  const check = (): boolean => {
    const checked: ProfileFieldErrors = validateDraft(draft, country);
    const first = firstInvalidField(checked);
    if (!first) return true;
    setShowErrors(true);
    toast.show(blockedSaveToast(first, checked[first] ?? ""));
    focus.focusField(first);
    return false;
  };
  const save = (onSaved: OnSaved): void => {
    if (isSaving || !check()) return;
    if (!hotel) return create.mutate(saveBody(draft, notesEditable), outcome(onSaved));
    const body = hotelUpdateBody(draft, hotel, notesEditable);
    if (Object.keys(body).length === 0) return onSaved(hotel.id);
    update.mutate({ hotelId: hotel.id, body }, outcome(onSaved));
  };
  const errors = errorsOnShow(showErrors ? validateDraft(draft, country) : {}, refused);
  return {
    fields: { draft, patch, errors, fieldRef: focus.fieldRef },
    notesEditable,
    isChanged: isDraftChanged(draft, draftFromHotel(hotel)),
    isSaving,
    check,
    save,
  };
}
