import { useMemo } from "react";

import { useUpdateVendorOption, useWeddingFunctions } from "@ampm/api-client";
import {
  vendorOptionUpdateRequest,
  type VendorOptionItem,
  type VendorOptionUpdateRequest,
  type WeddingProjectStaffView,
} from "@ampm/core";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { functionChoices, NONE } from "@/features/wedding-budget/budget-line-form";
import { useFunctionPermissions } from "@/features/wedding-functions/use-function-permissions";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

export interface OptionSheetProps {
  readonly wedding: WeddingProjectStaffView;
  readonly option: VendorOptionItem;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

interface OptionDraft {
  readonly functionId: string;
  readonly scopeText: string;
  /** The one AMPM would choose, of those offered for the same work. */
  readonly isPick: boolean;
  readonly internalNotes: string;
}

const asItIs = (draft: OptionDraft): OptionDraft => draft;

/**
 * What the option says now. The option itself changes with every read, as the link to its picture does, and what is
 * typed must not start again with it.
 */
function useStored(option: VendorOptionItem): OptionDraft {
  const { function: fn, scopeText, isPick, internalNotes } = option;
  const functionId = fn?.id ?? NONE;
  return useMemo(
    () => ({
      functionId,
      scopeText: scopeText ?? "",
      isPick,
      internalNotes: internalNotes ?? "",
    }),
    [functionId, scopeText, isPick, internalNotes],
  );
}

const bodyOf = ({ functionId, scopeText, isPick, internalNotes }: OptionDraft) => ({
  functionId: functionId === NONE ? null : functionId,
  scopeText: textOrNull(withoutNul(scopeText)),
  isPick,
  internalNotes: textOrNull(withoutNul(internalNotes)),
});

/**
 * The state, the check and the save of what an option says: only what changed is sent, and a save that changed
 * nothing closes the sheet.
 *
 *   const form = useOptionForm({ wedding, option, isOpen, onClose });
 */
export function useOptionForm({ wedding, option, isOpen, onClose }: OptionSheetProps) {
  const { canOpen } = useFunctionPermissions(wedding);
  const functions = useWeddingFunctions(wedding.id, { enabled: isOpen && canOpen }).data?.items;
  const update = useUpdateVendorOption(wedding.id, option.id);
  const change = useSheetChange(onClose);
  const stored = useStored(option);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, stored, asItIs);
  // The family has these words, so they can be changed and not taken away.
  const isMissing = option.presentedAt !== null && bodyOf(draft).scopeText === null;
  const submit = (): void => {
    if (update.isPending) return;
    if (isMissing) return setShowErrors(true);
    const body: VendorOptionUpdateRequest = changedEntries(bodyOf(draft), bodyOf(stored));
    if (!vendorOptionUpdateRequest.safeParse(body).success) return onClose();
    change(update, body, ({ vendor }) => ({
      title: `${vendor.name} is saved`,
      tone: "success",
    }));
  };
  return {
    draft,
    patch,
    functions: functionChoices(
      (functions ?? []).filter(({ status }) => status !== "cancelled"),
      option.function,
    ),
    scopeError: showErrors && isMissing ? "The family reads this, so it can’t be empty" : undefined,
    isPending: update.isPending,
    submit,
  };
}

export type OptionForm = ReturnType<typeof useOptionForm>;
