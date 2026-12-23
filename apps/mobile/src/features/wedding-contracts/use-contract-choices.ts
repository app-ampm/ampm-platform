import { useWeddingPlaces } from "@ampm/api-client";
import type { BudgetLineInternalView, WeddingProjectStaffView } from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { choicesOf } from "@/features/wedding-budget/budget-line-form";
import type { BudgetRow } from "@/features/wedding-budget/budget-groups";
import { useBudgetPermissions } from "@/features/wedding-budget/use-budget-permissions";
import { useBudgetRows } from "@/features/wedding-budget/use-budget-rows";
import { useWeddingPlacesPermissions } from "@/features/weddings/use-wedding-places-permissions";

import { partyOf, type ContractTarget } from "./contract-form";
import { isWithSupplier } from "./contracts.format";

/** Whether a line can be put on this contract, or is on it: from its side, on no other, and agreed once it is signed. */
function canTake({ line, costs }: BudgetRow, target: ContractTarget): boolean {
  if (line.side !== partyOf(target)) return false;
  const on = costs?.contract ?? null;
  if (typeof target === "string") return on === null;
  if (on !== null) return on.id === target.id;
  return target.status === "draft" || target.status === "sent" || line.status === "approved";
}

export interface ContractChoices {
  /** The wedding's hotels, the contract's own among them. */
  readonly hotels: readonly SelectOption<string>[];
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
  const { canOpen } = useWeddingPlacesPermissions(wedding);
  const isHotels = partyOf(target) === "hotel";
  const places = useWeddingPlaces(wedding.id, { enabled: isOpen && isHotels && canOpen });
  const { rows, budget, error } = useBudgetRows(wedding);
  const { canOpen: canReadBudget } = useBudgetPermissions(wedding);
  const lines = rows.filter((row) => canTake(row, target)).map(({ line }) => line);
  const own =
    typeof target !== "string" && isWithSupplier(target) && target.supplier.hotelId
      ? { id: target.supplier.hotelId, name: target.supplier.name }
      : null;
  const hotels = (places.data?.hotels ?? []).map(({ hotel }) => hotel);
  return {
    hotels: choicesOf(hotels, own),
    lines,
    linesHint: hintOf(lines.length, {
      canOpen: canReadBudget,
      isHere: budget !== null,
      hasFailed: error !== null,
    }),
  };
}
