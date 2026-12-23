import { useState } from "react";

import { useCreateVendor, useUpdateVendor } from "@ampm/api-client";
import { isAppError, type VendorProfile } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { blockedSaveToastFor } from "@/features/hotels-admin/hotel-form-fields";
import { useFieldFocus, type FieldFocus } from "@/features/hotels-admin/use-field-focus";

import {
  checkVendor,
  draftFromVendor,
  isDraftChanged,
  placeRefusals,
  VENDOR_FIELD_ORDER,
  VENDOR_LABELS,
  vendorBody,
  vendorChanges,
  type VendorDraft,
  type VendorErrors,
  type VendorField,
} from "./vendor-form";

export interface VendorForm {
  /** The vendor as the form opened it. */
  readonly opened: VendorDraft;
  readonly draft: VendorDraft;
  readonly patch: (next: Partial<VendorDraft>) => void;
  readonly errors: VendorErrors;
  readonly fieldRef: FieldFocus<VendorField>["fieldRef"];
  readonly isChanged: boolean;
  readonly isSaving: boolean;
  /** Checks and saves; `onSaved` runs with the vendor's id, at once when nothing changed. */
  readonly save: (onSaved: (vendorId: string) => void) => void;
}

/** The errors on show, each under its field; showing some names the first in a toast and focuses it. */
function useVendorErrors() {
  const toast = useToast();
  const { fieldRef, focusField } = useFieldFocus<VendorField>();
  const [errors, setErrors] = useState<VendorErrors>({});
  return {
    errors,
    fieldRef,
    /** An edited field waits for the next save. */
    clear: (edited: Partial<VendorDraft>): void =>
      setErrors((shown) =>
        Object.fromEntries(Object.entries(shown).filter(([field]) => !(field in edited))),
      ),
    /** Shows them, and says whether there was any. */
    show: (found: VendorErrors): boolean => {
      setErrors(found);
      const first = VENDOR_FIELD_ORDER.find((field) => found[field] !== undefined);
      if (!first) return false;
      toast.show(blockedSaveToastFor(VENDOR_LABELS[first], found[first] ?? ""));
      focusField(first);
      return true;
    },
  };
}

/** The server's refusal of a field, or of a name another vendor of that city has already. */
function refusalsOf(error: unknown): VendorErrors {
  if (!isAppError(error)) return {};
  if (error.code === "conflict") return { name: error.message };
  return error.code === "validation_failed" ? placeRefusals(error.details ?? []) : {};
}

/**
 * The vendor form's state, checks and save (TW-61): `null` makes a new one; a vendor edits it, sending only what
 * changed. An error is under its field, named in a toast, and has the focus.
 *
 *   const form = useVendorForm(null);
 *   form.save((vendorId) => router.replace(vendorHref(vendorId)));
 */
export function useVendorForm(vendor: VendorProfile | null): VendorForm {
  const toast = useToast();
  const [opened] = useState(() => draftFromVendor(vendor));
  const [draft, setDraft] = useState(opened);
  const { errors, fieldRef, clear, show } = useVendorErrors();
  const create = useCreateVendor();
  const update = useUpdateVendor(vendor?.id ?? "");
  const isSaving = create.isPending || update.isPending;
  const onError = (error: unknown): void => {
    if (show(refusalsOf(error))) return;
    const title = isAppError(error) ? error.message : "That didn’t reach us. Try again.";
    toast.show({ title, tone: "danger" });
  };
  const save = (onSaved: (vendorId: string) => void): void => {
    if (isSaving || show(checkVendor(draft))) return;
    const onSuccess = ({ id, name }: VendorProfile): void => {
      toast.show({
        title: vendor ? `${name} is saved` : `${name} is on the list`,
        tone: "success",
      });
      onSaved(id);
    };
    if (vendor) {
      const body = vendorChanges(draft, opened);
      if (Object.keys(body).length === 0) return onSaved(vendor.id);
      return update.mutate(body, { onSuccess, onError });
    }
    const body = vendorBody(draft);
    if (body) create.mutate(body, { onSuccess, onError });
  };
  const patch = (next: Partial<VendorDraft>): void => {
    setDraft((prev) => ({ ...prev, ...next }));
    clear(next);
  };
  const isChanged = isDraftChanged(draft, opened);
  return { opened, draft, patch, errors, fieldRef, isChanged, isSaving, save };
}
