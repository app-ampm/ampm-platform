import { useGiveNumbers } from "@ampm/api-client";
import type { FunctionGivenNumbers } from "@ampm/core";

import { guestsWords } from "@/features/guests/guests.format";
import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkNumbers,
  draftToGive,
  fieldsFor,
  GIVE_LABELS,
  GIVE_ORDER,
  giveBody,
  guestsIn,
  type GiveErrors,
  type NumberField,
} from "./give-form";

export interface GiveTarget {
  readonly projectId: string;
  /** The function whose numbers are given; null while the sheet is closed. */
  readonly target: FunctionGivenNumbers | null;
  readonly onClose: () => void;
}

const NO_ERRORS = {} as Partial<GiveErrors>;

/**
 * The state, the checks and the save of a function's numbers. They are the ones the person saw when the sheet opened:
 * an answer that comes meanwhile changes nothing in it.
 *
 *   const form = useGiveForm({ projectId, target, onClose });
 */
export function useGiveForm({ projectId, target, onClose }: GiveTarget) {
  const isOpen = target !== null;
  const fn = useAtOpening(isOpen, target);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, fn, draftToGive);
  const give = useGiveNumbers(projectId);
  const change = useSheetChange(onClose);
  const checks = useBlockedSave(GIVE_LABELS, GIVE_ORDER);
  const errors = checkNumbers(draft);
  const guests = guestsIn(draft);
  const submit = (): void => {
    if (!fn || give.isPending) return;
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors)) return;
    const said = fn.isOff ? "They know it’s off" : `${guestsWords(guests)} given for ${fn.name}`;
    change(give, giveBody(fn, draft), () => ({ title: said, tone: "success" }));
  };
  return {
    fn,
    fields: fn && !fn.isOff ? fieldsFor(fn) : [],
    draft,
    guests,
    setNumber: (field: NumberField, text: string): void =>
      patch({ numbers: { ...draft.numbers, [field]: text } }),
    setGivenTo: (givenTo: string): void => patch({ givenTo }),
    errors: showErrors ? errors : NO_ERRORS,
    fieldRef: checks.fieldRef,
    isPending: give.isPending,
    submit,
  };
}

export type GiveForm = ReturnType<typeof useGiveForm>;
