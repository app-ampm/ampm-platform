import type { SupplierContract, VendorOptionItem, WeddingBill } from "@ampm/core";

import type { PriceFigures } from "@/features/vendor-prices/vendor-prices.format";
import { costText } from "@/features/wedding-budget/budget.format";
import type { VendorContractStart } from "@/features/wedding-contracts/contract-form";
import type { VendorBillStart } from "@/features/wedding-payments/bill-form";

/* What AMPM has on paper with one vendor of a wedding, and what a new paper starts from (TW-63, D-335). */

const isStanding = ({ status }: SupplierContract): boolean => status !== "terminated";

/** The line of the budget its price is on; none before the family was shown a price. */
const lineOfPrice = ({ version }: PriceFigures): string | null => version?.budgetLine?.id ?? null;

/**
 * What a new contract with the vendor starts from: what it is for, what AMPM pays for the price that counts, or else
 * its latest quote, and the line of the budget that price is on, unless a contract covers the line already.
 */
export function newContractWith(
  { id, category, function: fn }: VendorOptionItem,
  figures: PriceFigures,
  contracts: readonly SupplierContract[],
): VendorContractStart {
  const { version, quote } = figures;
  const lineId = lineOfPrice(figures);
  const isCovered = contracts
    .filter(isStanding)
    .some(({ lines }) => lines.some((line) => line.id === lineId));
  return {
    optionId: id,
    title: version?.title ?? (fn ? `${category.name}, ${fn.name}` : category.name),
    cost: (version && "cost" in version ? version.cost : null) ?? quote?.amount ?? null,
    lineIds: lineId === null || isCovered ? [] : [lineId],
  };
}

/** What an invoice of the vendor's starts from: the one line its contract covers, or the one its price is on. */
export function newBillFrom(
  { id }: VendorOptionItem,
  figures: PriceFigures,
  contracts: readonly SupplierContract[],
): VendorBillStart {
  const covered = contracts.filter(isStanding).flatMap(({ lines }) => lines);
  const [only, ...others] = covered;
  const isOne = only !== undefined && others.length === 0;
  return { optionId: id, lineId: isOne ? only.id : lineOfPrice(figures) };
}

/** "₹3,00,000 asked for, ₹1,50,000 paid", those that were cancelled left out; null while nothing was asked. */
export function askedAndPaid(bills: readonly WeddingBill[]): string | null {
  const standing = bills.filter(({ status }) => status !== "cancelled");
  const [first] = standing;
  if (!first) return null;
  const total = (amounts: readonly number[]) =>
    costText({ ...first.cost, minor: amounts.reduce((sum, minor) => sum + minor, 0) });
  const asked = total(standing.map(({ cost }) => cost.minor));
  return `${asked} asked for, ${total(standing.map(({ paid }) => paid.minor))} paid`;
}
