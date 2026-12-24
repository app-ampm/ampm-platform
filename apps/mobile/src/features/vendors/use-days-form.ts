import { useAddVendorDays, useUpdateVendorDays } from "@ampm/api-client";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkDays,
  DAYS_FIELD_ORDER,
  DAYS_LABELS,
  daysBody,
  daysChanges,
  draftFromDays,
  type DaysTarget,
} from "./vendor-days-form";

export interface DaysSheetProps {
  readonly vendorId: string;
  /** Days to change, "new" to write some down, or null while the sheet is closed. */
  readonly target: DaysTarget | null;
  readonly onClose: () => void;
}

/**
 * The state, the checks and the save of a vendor's days: a change sends only what is new, and one that changed
 * nothing closes the sheet.
 *
 *   const form = useDaysForm({ vendorId, target, onClose });
 */
export function useDaysForm({ vendorId, target: given, onClose }: DaysSheetProps) {
  const target = useLast(given);
  const window = target === "new" ? null : target;
  const add = useAddVendorDays(vendorId);
  const update = useUpdateVendorDays(vendorId);
  const send = useSheetChange(onClose);
  const form = useSheetDraft(given !== null, target, draftFromDays);
  const { blocked, fieldRef } = useBlockedSave(DAYS_LABELS, DAYS_FIELD_ORDER);
  const isPending = add.isPending || update.isPending;
  const submit = (): void => {
    if (given === null || isPending) return;
    const errors = checkDays(form.draft);
    form.setShowErrors(hasErrors(errors));
    if (blocked(errors)) return;
    if (window) {
      const body = daysChanges(form.draft, window);
      if (Object.keys(body).length === 0) return onClose();
      const change = { windowId: window.id, body };
      return send(update, change, () => ({ title: "The days are saved", tone: "success" }));
    }
    const body = daysBody(form.draft);
    if (body) send(add, body, () => ({ title: "The days are written down", tone: "success" }));
  };
  return {
    isNew: window === null,
    draft: form.draft,
    patch: form.patch,
    errors: form.showErrors ? checkDays(form.draft) : undefined,
    fieldRef,
    isPending,
    submit,
  };
}
