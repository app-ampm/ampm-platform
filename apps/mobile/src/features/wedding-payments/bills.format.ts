import { formatDay, isPaymentLate, stillOwed, type BudgetSide, type WeddingBill } from "@ampm/core";

import { costText } from "@/features/wedding-budget/budget.format";

import { invoiceChip, lastPaidOn, type PaymentChip } from "./payments.format";

/* What the team reads about the bills of a wedding's hotels and vendors (TW-81, D-325). AMPM's own money throughout. */

/** What a bill that is not there means, or one that is not this person's: the server never says which. */
export const BILL_NOT_FOUND = {
  title: "This invoice isn’t here",
  description: "The link may be old, or it isn’t one you work on.",
} as const;

/** What the button that writes one down reads, by whose it is. */
export const ADD_BILL: Readonly<Record<BudgetSide, string>> = {
  hotel: "One from a hotel",
  vendor: "One from a vendor",
};

/** The heading over the bills, by the sides the reader looks after. */
export function billsTitle(reads: readonly BudgetSide[]): string {
  if (reads.length !== 1) return "Bills we’ve had";
  return reads[0] === "hotel" ? "Bills from hotels" : "Bills from vendors";
}

export const billChip = (bill: WeddingBill, now: Date): PaymentChip =>
  invoiceChip(bill, bill.payments, now);

/** "From 2 Nov 2026, for Flowers for the sangeet", or its day alone where it is on no line. */
export const billAbout = ({ line, issueDate }: WeddingBill): string =>
  line ? `From ${formatDay(issueDate)}, for ${line.title}` : `From ${formatDay(issueDate)}`;

/**
 * Where a bill stands and what comes next, in a sentence or two.
 *
 * @example
 * billStanding(bill, new Date()); // "₹1,50,000 of it is paid. ₹1,50,000 is to be paid by 20 Dec 2026."
 */
export function billStanding(bill: WeddingBill, now: Date): string {
  const { status, cost, paid, dueDate, payments, cancelReason } = bill;
  if (status === "cancelled") return cancelReason ? `Cancelled: “${cancelReason}”` : "Cancelled.";
  if (status === "paid") {
    const day = lastPaidOn(payments);
    return day ? `All of it is paid, the last on ${formatDay(day)}.` : "All of it is paid.";
  }
  const soFar = paid.minor > 0 ? `${costText(paid)} of it is paid. ` : "";
  const owed = costText(stillOwed(cost, paid) ?? cost);
  const when = isPaymentLate(bill, now) ? "was due on" : "is to be paid by";
  return `${soFar}${owed} ${when} ${formatDay(dueDate)}.`;
}

/** What a screen reader hears for one bill of the list. */
export const billSummary = (bill: WeddingBill, now: Date): string =>
  [
    bill.supplier.name,
    `invoice ${bill.number}`,
    billAbout(bill),
    `we pay ${costText(bill.cost)}`,
    billChip(bill, now).label,
  ].join(", ");
