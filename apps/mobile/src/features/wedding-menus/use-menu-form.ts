import { useMemo, useState } from "react";

import {
  useCreateMenu,
  useUpdateMenu,
  useWeddingBudget,
  useWeddingFunctions,
  useWeddingVendors,
} from "@ampm/api-client";
import { isAppError, type MenuDetail, type WeddingProjectStaffView } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { wasShown } from "@/features/shown-versions/version.format";
import { choicesOf } from "@/features/wedding-budget/budget-line-form";
import { useBudgetPermissions } from "@/features/wedding-budget/use-budget-permissions";
import { useFunctionPermissions } from "@/features/wedding-functions/use-function-permissions";
import { useVendorOptionPermissions } from "@/features/wedding-vendors/use-vendor-option-permissions";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkMenu,
  cookChoices,
  draftFromMenu,
  lineChoices,
  MENU_FIELD_LABELS,
  MENU_FIELD_ORDER,
  menuBody,
  menuChanges,
  refusalsOf,
  type MenuDraft,
  type MenuErrors,
  type MenuParts,
} from "./menu-form";
import { useMenuPermissions } from "./use-menu-permissions";

export interface MenuFormTarget {
  readonly wedding: WeddingProjectStaffView;
  /** The menu being changed; null adds one. */
  readonly menu: MenuDetail | null;
  /** The function a new one is for, when it is added from that function's own page. */
  readonly functionId?: string | undefined;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /** Called with a menu just added, to go on with it. */
  readonly onAdded?: ((menuId: string) => void) | undefined;
}

/** What each choice offers, and which of them the reader may make at all. */
function useChoices({ wedding, menu, isOpen }: MenuFormTarget) {
  const { canOpen: readsFunctions } = useFunctionPermissions(wedding);
  const { canOpen: readsVendors } = useVendorOptionPermissions(wedding);
  const { canOpen: readsBudget } = useBudgetPermissions(wedding);
  const { canPrice } = useMenuPermissions(wedding);
  const when = (reads: boolean) => ({ enabled: isOpen && reads });
  const functions = useWeddingFunctions(wedding.id, when(readsFunctions)).data?.items ?? [];
  const vendors = useWeddingVendors(wedding.id, when(readsVendors)).data?.items ?? [];
  const lines = useWeddingBudget(wedding.id, when(readsBudget && canPrice)).data?.lines ?? [];
  const goingAhead = functions.filter(({ status }) => status !== "cancelled");
  const parts: MenuParts = {
    caterer: readsVendors,
    price: canPrice,
    line: canPrice && readsBudget,
  };
  return {
    parts,
    functions: choicesOf(goingAhead, menu?.function),
    cooks: cookChoices(vendors, menu?.cook),
    lines: lineChoices(lines, menu?.price?.line),
  };
}

/** The server's word on a field, until that field changes. */
function useRefusals() {
  const [refusals, setRefusals] = useState<MenuErrors>({});
  const show = (error: Error): boolean => {
    const said = isAppError(error) ? refusalsOf(error.details ?? []) : {};
    setRefusals(said);
    return Object.keys(said).length > 0;
  };
  return { refusals, show, clear: () => setRefusals({}) };
}

interface SaveProps extends Omit<MenuFormTarget, "isOpen" | "functionId"> {
  readonly parts: MenuParts;
  /** Shows a refusal on its field; true when it has one. */
  readonly isShown: (error: Error) => boolean;
}

/** Adds the menu, or saves what changed of it; nothing changed closes the sheet. */
function useSaveMenu({ wedding, menu, onClose, onAdded, parts, isShown }: SaveProps) {
  const create = useCreateMenu(wedding.id);
  const update = useUpdateMenu({ projectId: wedding.id, menuId: menu?.id ?? "" });
  const change = useSheetChange(onClose);
  const save = (draft: MenuDraft): void => {
    const title = draft.title.trim();
    if (!menu) {
      const added = ({ id }: MenuDetail) => {
        onAdded?.(id);
        return { title: `${title} is on this wedding`, tone: "success" } as const;
      };
      return change(create, menuBody(draft, parts), added, isShown);
    }
    const body = menuChanges(draft, menu, parts);
    if (Object.keys(body).length === 0) return onClose();
    change(update, body, () => ({ title: `${title} is saved`, tone: "success" }), isShown);
  };
  return { save, isPending: create.isPending || update.isPending };
}

/**
 * The state, the checks and the save of a menu's sheet: an edit sends only what it changed, and nobody sends a part that
 * is not theirs to set.
 *
 *   const form = useMenuForm({ wedding, menu: null, isOpen, onClose });
 */
export function useMenuForm(target: MenuFormTarget) {
  const { isOpen, functionId = null } = target;
  const menu = useAtOpening(isOpen, target.menu);
  const source = useMemo(() => ({ menu, functionId }), [menu, functionId]);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, source, draftFromMenu);
  const choices = useChoices({ ...target, menu });
  const { refusals, show, clear } = useRefusals();
  const { save, isPending } = useSaveMenu({ ...target, menu, parts: choices.parts, isShown: show });
  const checks = useBlockedSave(MENU_FIELD_LABELS, MENU_FIELD_ORDER);
  const errors = checkMenu(draft);
  const submit = (): void => {
    if (isPending) return;
    setShowErrors(hasErrors(errors));
    if (!checks.blocked(errors)) save(draft);
  };
  return {
    draft,
    patch: (next: Partial<MenuDraft>): void => {
      clear();
      patch(next);
    },
    choices,
    /** They said yes to a menu for that evening, so it stays that evening's. */
    isFunctionFixed: menu !== null && wasShown(menu),
    errors: { ...(showErrors ? errors : {}), ...refusals } as MenuErrors,
    fieldRef: checks.fieldRef,
    isPending,
    submit,
  };
}

export type MenuForm = ReturnType<typeof useMenuForm>;
