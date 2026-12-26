import { useAddCue, useChangeCue } from "@ampm/api-client";
import type { WeddingRunOfShow } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { holderOptions } from "@/features/wedding-day/holder-draft";
import { NO_VENDOR, vendorOptions } from "@/features/wedding-day/vendor-choice";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  CUE_FIELD_ORDER,
  CUE_LABELS,
  cueBody,
  cueEdits,
  cueErrors,
  cueOf,
  draftFromCue,
  type CueErrors,
  type CueTarget,
} from "./cue-form";

export interface CueSheetProps extends Pick<WeddingRunOfShow, "people" | "vendors"> {
  readonly projectId: string;
  /** A moment they change keeps a vendor: without one it would be theirs no more. */
  readonly isVendorsOnly: boolean;
  /** Null while the sheet is closed. */
  readonly target: CueTarget | null;
  readonly onClose: () => void;
}

const NO_ERRORS: Partial<CueErrors> = {};

/**
 * The state, the rules and the save of a moment's sheet: a change sends only what it changed, and one that changed
 * nothing closes the sheet.
 *
 *   const form = useCueForm({ projectId, people, vendors, isVendorsOnly, target, onClose });
 */
export function useCueForm(props: CueSheetProps) {
  const { projectId, people, vendors, isVendorsOnly, target, onClose } = props;
  const isOpen = target !== null;
  const opened = useAtOpening(isOpen, target);
  const cue = cueOf(opened);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, opened, draftFromCue);
  const add = useAddCue(projectId);
  const update = useChangeCue(projectId);
  const change = useSheetChange(onClose);
  const checks = useBlockedSave(CUE_LABELS, CUE_FIELD_ORDER);
  const errors = cueErrors(draft);
  const isPending = add.isPending || update.isPending;
  const submit = (): void => {
    if (!opened || isPending) return;
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors)) return;
    const { function: fn } = opened;
    const said = (title: string) => () => ({ title, tone: "success" }) as const;
    if (!cue) {
      const { caller = null, ...body } = cueBody(fn, draft);
      return change(add, { functionId: fn.id, ...body, caller }, said(`Added to the ${fn.name}`));
    }
    const changes = cueEdits(fn, draft, draftFromCue(opened));
    if (Object.keys(changes).length === 0) return onClose();
    change(update, { cueId: cue.id, change: changes }, said("The moment is saved"));
  };
  const choices = vendorOptions(vendors, cue?.vendor ?? null);
  return {
    cue,
    function: opened?.function ?? null,
    draft,
    patch,
    callers: holderOptions(people, cue?.caller),
    vendors: isVendorsOnly ? choices.filter(({ value }) => value !== NO_VENDOR) : choices,
    errors: showErrors ? errors : NO_ERRORS,
    fieldRef: checks.fieldRef,
    isPending,
    submit,
  };
}

export type CueForm = ReturnType<typeof useCueForm>;
