import type { WeddingProjectStaffView } from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { useBudgetRows } from "@/features/wedding-budget/use-budget-rows";
import { useHotelChoices } from "@/features/weddings/use-hotel-choices";

import { NO_LINE, sideOf, type BillTarget } from "./bill-form";

export interface BillChoices {
  /** The wedding's hotels, the bill's own among them. */
  readonly hotels: readonly SelectOption<string>[];
  /** That it is on no line, then the lines bought from its side. */
  readonly lines: readonly SelectOption<string>[];
}

/** What a bill of this wedding can be from, and what it can be spent on. */
export function useBillChoices(
  wedding: WeddingProjectStaffView,
  target: BillTarget,
  isOpen: boolean,
): BillChoices {
  const side = sideOf(target);
  const bill = typeof target === "string" ? null : target;
  const { rows } = useBudgetRows(wedding);
  const hotels = useHotelChoices(wedding, {
    enabled: isOpen && side === "hotel",
    own: bill?.supplier,
  });
  const lines = rows
    .filter(({ line }) => line.side === side)
    .map(({ line }) => ({ value: line.id, label: line.title }));
  const own = bill?.line;
  const isMissing = own && !lines.some(({ value }) => value === own.id);
  return {
    hotels,
    lines: [
      { value: NO_LINE, label: "No line of the budget" },
      ...(isMissing ? [{ value: own.id, label: own.title }] : []),
      ...lines,
    ],
  };
}
