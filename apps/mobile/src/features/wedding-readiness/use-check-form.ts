import { useAddCheck, useChangeCheck } from "@ampm/api-client";
import type { ReadinessCheck, WeddingReadiness } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { holderOptions } from "@/features/wedding-day/holder-draft";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  CHECK_FIELD_ORDER,
  CHECK_LABELS,
  checkBody,
  checkChanges,
  checkErrors,
  draftFromCheck,
  type CheckErrors,
} from "./check-form";

/** The function a check is for, and the check itself, or "new" for one more. */
export interface CheckTarget {
  readonly functionId: string;
  readonly functionName: string;
  readonly check: ReadinessCheck | "new";
}

export interface CheckSheetProps {
  readonly projectId: string;
  readonly people: WeddingReadiness["people"];
  /** Null while the sheet is closed. */
  readonly target: CheckTarget | null;
  readonly onClose: () => void;
}

const NO_ERRORS: Partial<CheckErrors> = {};

/**
 * The state, the rules and the save of a check's sheet: a change sends only what it changed, and one that changed
 * nothing closes the sheet.
 *
 *   const form = useCheckForm({ projectId, people, target, onClose });
 */
export function useCheckForm({ projectId, people, target, onClose }: CheckSheetProps) {
  const isOpen = target !== null;
  const opened = useAtOpening(isOpen, target);
  const check = opened === null || opened.check === "new" ? null : opened.check;
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, check, draftFromCheck);
  const add = useAddCheck(projectId);
  const update = useChangeCheck(projectId);
  const change = useSheetChange(onClose);
  const checks = useBlockedSave(CHECK_LABELS, CHECK_FIELD_ORDER);
  const errors = checkErrors(draft);
  const isPending = add.isPending || update.isPending;
  const submit = (): void => {
    if (!opened || isPending) return;
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors)) return;
    const said = (title: string) => () => ({ title, tone: "success" }) as const;
    if (!check) {
      const given = { functionId: opened.functionId, check: checkBody(draft) };
      return change(add, given, said(`Added to the ${opened.functionName}`));
    }
    const changes = checkChanges(draft, draftFromCheck(check));
    if (Object.keys(changes).length === 0) return onClose();
    change(update, { checkId: check.id, change: changes }, said("The check is saved"));
  };
  return {
    check,
    functionName: opened?.functionName ?? "",
    draft,
    patch,
    owners: holderOptions(people, check?.owner),
    errors: showErrors ? errors : NO_ERRORS,
    fieldRef: checks.fieldRef,
    isPending,
    submit,
  };
}

export type CheckForm = ReturnType<typeof useCheckForm>;
