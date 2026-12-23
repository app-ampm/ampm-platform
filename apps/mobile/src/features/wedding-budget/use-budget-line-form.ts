import {
  useAddBudgetLine,
  useBudgetCategories,
  useUpdateBudgetLine,
  useWeddingFunctions,
} from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import {
  useBlockedSave,
  useSheetDraft,
  type BlockedSave,
} from "@/features/hotels-admin/use-sheet-form";
import { useFunctionPermissions } from "@/features/wedding-functions/use-function-permissions";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  BUDGET_LINE_FIELD_ORDER,
  BUDGET_LINE_LABELS,
  budgetLineBody,
  budgetLineChanges,
  checkBudgetLine,
  choicesOf,
  draftFromLine,
  functionChoices,
  type BudgetLineDraft,
  type BudgetLineErrors,
  type BudgetLineField,
  type EditedLine,
} from "./budget-line-form";
import { useBudgetPermissions, type LineRights } from "./use-budget-permissions";

export interface BudgetLineTarget {
  readonly wedding: WeddingProjectStaffView;
  /** The line being changed; null adds one. */
  readonly line: EditedLine | null;
  readonly open: boolean;
  readonly onClose: () => void;
}

export interface BudgetLineForm extends Pick<BlockedSave<BudgetLineField>, "fieldRef"> {
  readonly draft: BudgetLineDraft;
  readonly patch: (next: Partial<BudgetLineDraft>) => void;
  /** None until a save has been blocked. */
  readonly errors: Partial<BudgetLineErrors>;
  readonly rights: Pick<LineRights, "canEditCost" | "canChooseSide">;
  /** A signed contract pays for it, so its amount is settled. */
  readonly isBound: boolean;
  /** A contract pays for it, signed or not, so it is bought from that side. */
  readonly isOnContract: boolean;
  readonly categories: ReturnType<typeof choicesOf>;
  readonly functions: ReturnType<typeof functionChoices>;
  readonly isPending: boolean;
  readonly submit: () => void;
}

/** What a line can be sorted under and be for, its own kept while it is retired or cancelled. */
function useChoices({ wedding, line, open }: BudgetLineTarget) {
  const { canOpen } = useFunctionPermissions(wedding);
  const categories = useBudgetCategories({ enabled: open }).data?.items ?? [];
  const functions = useWeddingFunctions(wedding.id, { enabled: open && canOpen }).data?.items ?? [];
  return {
    categories: choicesOf(
      categories.filter(({ isActive }) => isActive),
      line?.category,
    ),
    functions: functionChoices(
      functions.filter(({ status }) => status !== "cancelled"),
      line?.function,
    ),
  };
}

/**
 * The state, the checks and the save of a budget line's sheet: an edit sends only what it changed, and one
 * that changed nothing closes the sheet.
 *
 *   const form = useBudgetLineForm({ wedding, line, open, onClose });
 */
export function useBudgetLineForm(target: BudgetLineTarget): BudgetLineForm {
  const { wedding, line, open, onClose } = target;
  const add = useAddBudgetLine(wedding.id);
  const update = useUpdateBudgetLine(wedding.id, line?.id ?? "");
  const change = useSheetChange(onClose);
  const permissions = useBudgetPermissions(wedding);
  const may = line ? permissions.rightsOn(line) : permissions.newLineRights;
  // A cost that could not be read is not offered as an empty one to fill in.
  const canEditCost = may.canEditCost && (line === null || line.cost !== undefined);
  const rights = { canEditCost, canChooseSide: may.canChooseSide };
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(open, line, draftFromLine);
  const checks = useBlockedSave(BUDGET_LINE_LABELS, BUDGET_LINE_FIELD_ORDER);
  const isPending = add.isPending || update.isPending;
  const submit = (): void => {
    if (isPending) return;
    const errors = checkBudgetLine(draft);
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors)) return;
    const title = draft.title.trim();
    if (!line) {
      const said = { title: `${title} is in the budget`, tone: "success" } as const;
      return change(add, budgetLineBody(draft, rights.canEditCost), () => said);
    }
    const body = budgetLineChanges(draft, line, rights.canEditCost);
    if (Object.keys(body).length === 0) return onClose();
    change(update, body, () => ({ title: `${title} is saved`, tone: "success" }));
  };
  return {
    draft,
    patch,
    errors: showErrors ? checkBudgetLine(draft) : {},
    rights,
    isBound: line?.status === "committed",
    isOnContract: line?.status === "committed" || Boolean(line?.contract),
    ...useChoices(target),
    fieldRef: checks.fieldRef,
    isPending,
    submit,
  };
}
