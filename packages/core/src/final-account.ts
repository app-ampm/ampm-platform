import { marginPercent } from "./budget-sums";
import type { Money } from "./schemas/common";
import type { FinalFigures, KeptFigures } from "./schemas/final-account";

/* What a wedding came to in the end (D-426). Whole paise, so nothing is lost on the way. */

type Costs = Pick<KeptFigures, "hotelCost" | "vendorCost" | "otherCost">;

const inr = (minor: number): Money => ({ minor, currency: "INR" });

/**
 * What the wedding cost AMPM, whoever it was bought from.
 *
 * @example
 * costOf(account.kept); // { minor: 89_45_000_00, currency: "INR" }
 */
export const costOf = ({ hotelCost, vendorCost, otherCost }: Costs): Money =>
  inr(hotelCost.minor + vendorCost.minor + otherCost.minor);

/**
 * What is left once the cost is paid, as an amount and as a part of what was billed.
 *
 * @example
 * leftOf({ billed, hotelCost, vendorCost, otherCost }).marginPercent; // 18.2
 */
export function leftOf(
  figures: Costs & Pick<KeptFigures, "billed">,
): Pick<FinalFigures, "cost" | "margin" | "marginPercent"> {
  const cost = costOf(figures);
  const { billed } = figures;
  return {
    cost,
    margin: inr(billed.minor - cost.minor),
    marginPercent: marginPercent(billed, cost),
  };
}

/** How much more was billed, and spent, than when the account was prepared; below zero is less. */
export interface AccountShift {
  readonly billed: Money;
  readonly cost: Money;
}

/**
 * What is new since the account was prepared; null while it still says the same. What the family or AMPM pays later is
 * no news: the invoices and the bills were in it already.
 *
 * @example
 * shiftOf(account.kept, account.now)?.cost; // a bill of 40,000 rupees came in since
 */
export function shiftOf(
  kept: KeptFigures,
  now: Costs & Pick<KeptFigures, "billed">,
): AccountShift | null {
  const isSame = (["billed", "hotelCost", "vendorCost", "otherCost"] as const).every(
    (figure) => kept[figure].minor === now[figure].minor,
  );
  if (isSame) return null;
  return {
    billed: inr(now.billed.minor - kept.billed.minor),
    cost: inr(costOf(now).minor - costOf(kept).minor),
  };
}
