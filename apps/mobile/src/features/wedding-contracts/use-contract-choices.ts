import type { BudgetLineInternalView, WeddingProjectStaffView } from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { useVendorChoices } from "@/features/paper-suppliers/use-vendor-choices";
import type { BudgetRow } from "@/features/wedding-budget/budget-groups";
import { useBudgetPermissions } from "@/features/wedding-budget/use-budget-permissions";
import { useBudgetRows } from "@/features/wedding-budget/use-budget-rows";
import { useHotelChoices } from "@/features/weddings/use-hotel-choices";

import { contractOf, partyOf, type ContractTarget } from "./contract-form";
import { isWithSupplier } from "./contracts.format";

/** Whether a line can be put on this contract, or is on it: from its side, on no other, and agreed once it is signed. */
function canTake({ line, costs }: BudgetRow, target: ContractTarget): boolean {
  if (line.side !== partyOf(target)) return false;
  const on = costs?.contract ?? null;
  const contract = contractOf(target);
  if (contract === null) return on === null;
  if (on !== null) return on.id === contract.id;
  return contract.status === "draft" || contract.status === "sent" || line.status === "approved";
}

export interface ContractChoices {
  /** The wedding's hotels, the contract's own among them. */
  readonly hotels: readonly SelectOption<string>[];
  /** The vendors its family chose, and "Someone else"; none when it has none. */
  readonly vendors: readonly SelectOption<string>[];
  /** They are still being read: who it is with is a list that fills in, and keeps the cursor meanwhile. */
  readonly isReading: boolean;
  /** The lines of the budget it can pay for; none while the budget is not here. */
  readonly lines: readonly BudgetLineInternalView[];
  /** What the form says over them, or in their place. */
  readonly linesHint: string;
}

/** Someone may write a contract on a wedding whose budget they do not read, and then others pick its lines. */
function hintOf(
  count: number,
  { canOpen, isHere, hasFailed }: Record<"canOpen" | "isHere" | "hasFailed", boolean>,
) {
  if (!canOpen) return "Someone who works on this wedding’s budget picks the lines it pays for.";
  if (hasFailed) return "The budget couldn’t be read. Save this, and pick its lines later.";
  if (!isHere) return "Reading the budget…";
  return count > 0
    ? "Lines of the budget. Each can be on one contract."
    : "No line of the budget is free for it.";
}

/** What a contract of this wedding can be with, and pay for. */
export function useContractChoices(
  wedding: WeddingProjectStaffView,
  target: ContractTarget,
  isOpen: boolean,
): ContractChoices {
  const { rows, budget, error } = useBudgetRows(wedding);
  const { canOpen: canReadBudget } = useBudgetPermissions(wedding);
  const lines = rows.filter((row) => canTake(row, target)).map(({ line }) => line);
  const contract = contractOf(target);
  const own = contract && isWithSupplier(contract) ? contract.supplier : undefined;
  const party = partyOf(target);
  const hotels = useHotelChoices(wedding, { enabled: isOpen && party === "hotel", own });
  const vendors = useVendorChoices(wedding, {
    paper: "contract",
    enabled: isOpen && party === "vendor",
    own,
  });
  return {
    hotels: hotels.choices,
    vendors: vendors.choices,
    isReading: hotels.isReading || vendors.isReading,
    lines,
    linesHint: hintOf(lines.length, {
      canOpen: canReadBudget,
      isHere: budget !== null,
      hasFailed: error !== null,
    }),
  };
}
