import { useState } from "react";

import { useAddFunction, useFunctionOptions, useUpdateFunction } from "@ampm/api-client";
import {
  isAppError,
  type FunctionOptions,
  type WeddingFunction,
  type WeddingProjectStaffView,
} from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import {
  useBlockedSave,
  useSheetDraft,
  type BlockedSave,
} from "@/features/hotels-admin/use-sheet-form";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkFunction,
  draftFromFunction,
  FUNCTION_FIELD_LABELS,
  FUNCTION_FIELD_ORDER,
  functionBody,
  functionChanges,
  functionRefusals,
  type FunctionDraft,
  type FunctionErrors,
  type FunctionField,
} from "./function-form";

export interface FunctionFormTarget {
  readonly wedding: WeddingProjectStaffView;
  /** The function being changed; null adds one. */
  readonly fn: WeddingFunction | null;
  readonly open: boolean;
  readonly onClose: () => void;
}

export interface FunctionForm extends Pick<BlockedSave<FunctionField>, "fieldRef"> {
  readonly draft: FunctionDraft;
  readonly patch: (next: Partial<FunctionDraft>) => void;
  /** None until a save has been blocked, by the checks here or by the server. */
  readonly errors: Partial<FunctionErrors>;
  /** What it may be and where it may be held; undefined until they are read. */
  readonly options: FunctionOptions | undefined;
  readonly isPending: boolean;
  readonly submit: () => void;
}

const NO_REFUSALS: Partial<FunctionErrors> = {};
const NONE: FunctionErrors = {
  typeId: undefined,
  name: undefined,
  day: undefined,
  startTime: undefined,
  endTime: undefined,
  venue: undefined,
  guests: undefined,
};

/** The server's refusals, each under its field until the draft changes. */
function useRefusals(blocked: BlockedSave<FunctionField>["blocked"]) {
  const [refusals, setRefusals] = useState(NO_REFUSALS);
  return {
    refusals,
    clear: () => setRefusals(NO_REFUSALS),
    /** Whether the form shows this refusal itself, so no toast need repeat it. */
    show: (error: Error): boolean => {
      if (!isAppError(error) || error.code !== "validation_failed") return false;
      const placed = functionRefusals(error.details ?? []);
      setRefusals(placed);
      return blocked({ ...NONE, ...placed });
    },
  };
}

/**
 * The state, the checks and the save of a function's sheet: an edit sends only what it changed, and one that
 * changed nothing closes the sheet. A refusal the server names a field for is shown on it.
 *
 *   const form = useFunctionForm({ wedding, fn, open, onClose });
 */
export function useFunctionForm({ wedding, fn, open, onClose }: FunctionFormTarget): FunctionForm {
  const add = useAddFunction(wedding.id);
  const update = useUpdateFunction(wedding.id, fn?.id ?? "");
  const options = useFunctionOptions(wedding.id, { enabled: open });
  const change = useSheetChange(onClose);
  const sheet = useSheetDraft(open, fn, draftFromFunction);
  const { draft, showErrors, setShowErrors } = sheet;
  const checks = useBlockedSave(FUNCTION_FIELD_LABELS, FUNCTION_FIELD_ORDER);
  const { refusals, clear, show } = useRefusals(checks.blocked);
  const isPending = add.isPending || update.isPending;
  const patch = (next: Partial<FunctionDraft>): void => {
    clear();
    sheet.patch(next);
  };
  const submit = (): void => {
    if (isPending) return;
    const errors = checkFunction(draft, wedding);
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors)) return;
    const name = draft.name.trim();
    if (!fn) {
      const said = { title: `${name} is on this wedding`, tone: "success" } as const;
      return change(add, functionBody(draft), () => said, show);
    }
    const body = functionChanges(draft, fn);
    if (Object.keys(body).length === 0) return onClose();
    change(update, body, () => ({ title: `${name} is saved`, tone: "success" }), show);
  };
  const errors = { ...refusals, ...(showErrors ? withFaults(checkFunction(draft, wedding)) : {}) };
  return {
    draft,
    patch,
    errors,
    options: options.data,
    fieldRef: checks.fieldRef,
    isPending,
    submit,
  };
}

/** The errors that are there, so that a field with none keeps the server's word on it. */
const withFaults = (errors: FunctionErrors): Partial<FunctionErrors> =>
  Object.fromEntries(Object.entries(errors).filter(([, message]) => message !== undefined));
