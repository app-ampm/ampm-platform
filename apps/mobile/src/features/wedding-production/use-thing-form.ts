import { useAddProductionItem, useChangeProductionItem } from "@ampm/api-client";
import type { FunctionProduction, ProductionItem, WeddingProduction } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { vendorOptions } from "@/features/wedding-day/vendor-choice";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkOptions,
  draftFromThing,
  personOptions,
  THING_FIELD_ORDER,
  THING_LABELS,
  thingBody,
  thingChanges,
  thingErrors,
  type ThingErrors,
} from "./thing-form";

/** The function a thing is for, the checks it may stand behind, and the thing itself, or "new" for one more. */
export interface ThingTarget extends Pick<FunctionProduction, "function" | "checks"> {
  readonly item: ProductionItem | "new";
}

export interface ThingSheetProps {
  readonly projectId: string;
  readonly people: WeddingProduction["people"];
  readonly vendors: WeddingProduction["vendors"];
  /** Null while the sheet is closed. */
  readonly target: ThingTarget | null;
  readonly onClose: () => void;
}

const NO_ERRORS: Partial<ThingErrors> = {};

/**
 * The state, the rules and the save of the sheet for a thing a stage needs, as `useActForm` for an act.
 *
 *   const form = useThingForm({ projectId, people, vendors, target, onClose });
 */
export function useThingForm({ projectId, people, vendors, target, onClose }: ThingSheetProps) {
  const isOpen = target !== null;
  const opened = useAtOpening(isOpen, target);
  const item = opened === null || opened.item === "new" ? null : opened.item;
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, item, draftFromThing);
  const add = useAddProductionItem(projectId);
  const update = useChangeProductionItem(projectId);
  const change = useSheetChange(onClose);
  const checks = useBlockedSave(THING_LABELS, THING_FIELD_ORDER);
  const errors = thingErrors(draft);
  const isPending = add.isPending || update.isPending;
  const submit = (): void => {
    if (!opened || isPending) return;
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors)) return;
    const said = (title: string) => () => ({ title, tone: "success" }) as const;
    if (!item) {
      const given = { functionId: opened.function.id, ...thingBody(draft) };
      return change(add, given, said(`Added to the ${opened.function.name}`));
    }
    const changes = thingChanges(draft, draftFromThing(item));
    if (Object.keys(changes).length === 0) return onClose();
    change(update, { itemId: item.id, change: changes }, said("It is saved"));
  };
  return {
    item,
    functionName: opened?.function.name ?? "",
    draft,
    patch,
    owners: personOptions(people, item?.owner ?? null),
    vendors: vendorOptions(vendors, item?.vendor ?? null),
    checks: checkOptions(opened?.checks ?? []),
    errors: showErrors ? errors : NO_ERRORS,
    fieldRef: checks.fieldRef,
    isPending,
    submit,
  };
}

export type ThingForm = ReturnType<typeof useThingForm>;
