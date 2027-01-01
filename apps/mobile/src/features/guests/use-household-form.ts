import { useState } from "react";

import { useCreateHousehold, useUpdateHousehold } from "@ampm/api-client";
import { failureWords, isAppError, type Household } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { useFieldFocus, type FieldFocus } from "@/features/hotels-admin/use-field-focus";
import { useBlockedSaveToast } from "@/features/hotels-admin/use-sheet-form";

import { GUEST_LABELS, refusalsByPath, type Faults, type GuestField } from "./guest-form";
import {
  checkHousehold,
  draftFromHousehold,
  householdBody,
  householdChanges,
  isDraftChanged,
  type HouseholdDraft,
} from "./household-form";

export interface HouseholdForm {
  readonly draft: HouseholdDraft;
  readonly patch: (next: Partial<HouseholdDraft>) => void;
  /** By place: "side", "guests.0.phone". */
  readonly errors: Faults;
  readonly fieldRef: FieldFocus<string>["fieldRef"];
  readonly isChanged: boolean;
  readonly isSaving: boolean;
  /** Checks and saves; `onSaved` runs with the household's id, at once when nothing changed. */
  readonly save: (onSaved: (householdId: string) => void) => void;
}

export const HOUSEHOLD_LABELS = {
  name: "What to call them",
  side: "Whose side",
  tier: "Group",
  language: "Write to them in",
  invitedByContactId: "Invited by",
  maxAdditionalGuests: "They may add",
  takesWhatsapp: "They want messages on WhatsApp",
} as const;

/** The name of the field a fault is in: "guests.0.phone" is a guest's Mobile. */
function labelOf(place: string): string {
  const field = place.split(".").at(-1) ?? "";
  if (place in HOUSEHOLD_LABELS) return HOUSEHOLD_LABELS[place as keyof typeof HOUSEHOLD_LABELS];
  return field in GUEST_LABELS ? GUEST_LABELS[field as GuestField] : "The household";
}

/** The errors on show, each at its field; showing some names the first in a toast and focuses it. */
function useHouseholdErrors() {
  const sayBlocked = useBlockedSaveToast();
  const { fieldRef, focusField } = useFieldFocus<string>();
  const [errors, setErrors] = useState<Faults>({});
  return {
    errors,
    fieldRef,
    clear: () => setErrors({}),
    /** Shows them, and says whether there was any. */
    show: (found: Faults): boolean => {
      setErrors(found);
      const [first] = Object.entries(found);
      if (!first) return false;
      sayBlocked(labelOf(first[0]), first[1] ?? "");
      focusField(first[0]);
      return true;
    },
  };
}

const refusalsOf = (error: unknown): Faults =>
  isAppError(error) && error.code === "validation_failed"
    ? refusalsByPath(error.details ?? [])
    : {};

/**
 * The household form's state, checks and save (TW-51): `null` makes a new one with its people; a household edits what
 * is said of it as a whole, sending only what changed.
 *
 *   const form = useHouseholdForm(projectId, null);
 *   form.save((householdId) => router.replace(householdHref(projectId, householdId)));
 */
export function useHouseholdForm(projectId: string, household: Household | null): HouseholdForm {
  const toast = useToast();
  const [opened] = useState(() => draftFromHousehold(household));
  const [draft, setDraft] = useState(opened);
  const { errors, fieldRef, clear, show } = useHouseholdErrors();
  const create = useCreateHousehold(projectId);
  const update = useUpdateHousehold(projectId, household?.id ?? "");
  const isSaving = create.isPending || update.isPending;
  const onError = (error: unknown): void => {
    if (show(refusalsOf(error))) return;
    const title = failureWords(error, "We couldn’t save the household. Try again.");
    toast.show({ title, tone: "danger" });
  };
  const save = (onSaved: (householdId: string) => void): void => {
    if (isSaving || show(checkHousehold(draft, household === null))) return;
    const onSuccess = ({ id, name }: Household): void => {
      const title = household ? `${name} is saved` : `${name} is on the list`;
      toast.show({ title, tone: "success" });
      onSaved(id);
    };
    if (household) {
      const body = householdChanges(draft, opened);
      if (Object.keys(body).length === 0) return onSaved(household.id);
      return update.mutate(body, { onSuccess, onError });
    }
    const body = householdBody(draft);
    if (body) create.mutate(body, { onSuccess, onError });
  };
  const patch = (next: Partial<HouseholdDraft>): void => {
    setDraft((prev) => ({ ...prev, ...next }));
    clear();
  };
  const isChanged = isDraftChanged(draft, opened);
  return { draft, patch, errors, fieldRef, isChanged, isSaving, save };
}
