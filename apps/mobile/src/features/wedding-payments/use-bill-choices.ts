import type { WeddingProjectStaffView } from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { useVendorChoices } from "@/features/paper-suppliers/use-vendor-choices";
import { useBudgetRows } from "@/features/wedding-budget/use-budget-rows";
import { useHotelChoices } from "@/features/weddings/use-hotel-choices";

import { billOf, NO_LINE, sideOf, type BillTarget } from "./bill-form";

export interface BillChoices {
  /** The wedding's hotels, the bill's own among them. */
  readonly hotels: readonly SelectOption<string>[];
  /** The vendors its family chose, and "Someone else"; none when it has none. */
  readonly vendors: readonly SelectOption<string>[];
  /** They are still being read: who it is with is a list that fills in, and keeps the cursor meanwhile. */
  readonly isReading: boolean;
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
  const bill = billOf(target);
  const { rows } = useBudgetRows(wedding);
  const hotels = useHotelChoices(wedding, {
    enabled: isOpen && side === "hotel",
    own: bill?.supplier,
  });
  const vendors = useVendorChoices(wedding, {
    paper: "invoice",
    enabled: isOpen && side === "vendor",
    own: bill?.supplier,
  });
  const lines = rows
    .filter(({ line }) => line.side === side)
    .map(({ line }) => ({ value: line.id, label: line.title }));
  const own = bill?.line;
  const isMissing = own && !lines.some(({ value }) => value === own.id);
  return {
    hotels: hotels.choices,
    vendors: vendors.choices,
    isReading: hotels.isReading || vendors.isReading,
    lines: [
      { value: NO_LINE, label: "No line of the budget" },
      ...(isMissing ? [{ value: own.id, label: own.title }] : []),
      ...lines,
    ],
  };
}
