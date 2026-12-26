import { useAddArtist, useChangeArtist } from "@ampm/api-client";
import type { WeddingProduction } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { vendorOptions } from "@/features/wedding-day/vendor-choice";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  ACT_FIELD_ORDER,
  ACT_LABELS,
  actBody,
  actChanges,
  actErrors,
  actOf,
  draftFromAct,
  type ActErrors,
  type ActTarget,
} from "./act-form";

export interface ActSheetProps {
  readonly projectId: string;
  readonly vendors: WeddingProduction["vendors"];
  /** Null while the sheet is closed. */
  readonly target: ActTarget | null;
  readonly onClose: () => void;
}

const NO_ERRORS: Partial<ActErrors> = {};

/**
 * The state, the rules and the save of an act's sheet: a change sends only what it changed, and one that changed nothing
 * closes the sheet.
 *
 *   const form = useActForm({ projectId, vendors, target, onClose });
 */
export function useActForm({ projectId, vendors, target, onClose }: ActSheetProps) {
  const isOpen = target !== null;
  const opened = useAtOpening(isOpen, target);
  const act = actOf(opened);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, opened, draftFromAct);
  const add = useAddArtist(projectId);
  const update = useChangeArtist(projectId);
  const change = useSheetChange(onClose);
  const checks = useBlockedSave(ACT_LABELS, ACT_FIELD_ORDER);
  const errors = actErrors(draft);
  const isPending = add.isPending || update.isPending;
  const submit = (): void => {
    if (!opened || isPending) return;
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors)) return;
    const said = (title: string) => () => ({ title, tone: "success" }) as const;
    if (!act) {
      const given = { functionId: opened.function.id, ...actBody(draft) };
      return change(add, given, said(`Added to the ${opened.function.name}`));
    }
    const changes = actChanges(draft, draftFromAct(opened));
    if (Object.keys(changes).length === 0) return onClose();
    change(update, { artistId: act.id, change: changes }, said("The act is saved"));
  };
  return {
    act,
    functionName: opened?.function.name ?? "",
    draft,
    patch,
    vendors: vendorOptions(vendors, act?.vendor ?? null),
    errors: showErrors ? errors : NO_ERRORS,
    fieldRef: checks.fieldRef,
    isPending,
    submit,
  };
}

export type ActForm = ReturnType<typeof useActForm>;
