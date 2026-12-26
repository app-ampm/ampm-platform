import {
  clientAmount,
  formatAmount,
  formatDay,
  isPaymentLate,
  type FamilyMilestone,
  type Money,
  type PaymentMethod,
} from "@ampm/core";

import type { PdfRow, PdfTable } from "../../../pdf/pdf-table.js";

/* What a family is asked for and has paid, as the tables both of its statements print (D-326, D-426). */

export const NONE = "–";
export const NOT_YET = "Not yet";
const THE_REST = "The rest";

const METHOD: Readonly<Record<PaymentMethod, string>> = {
  gateway: "Online",
  bank_transfer: "Bank transfer",
  upi: "UPI",
  cheque: "Cheque",
  cash: "Cash",
};

export const price = ({ minor }: Pick<Money, "minor">): string => formatAmount(clientAmount(minor));
export const add = (amounts: readonly Money[]): Money => ({
  minor: amounts.reduce((sum, { minor }) => sum + minor, 0),
  currency: "INR",
});

function standing(milestone: FamilyMilestone, now: Date): string {
  const { status, received } = milestone;
  if (status === "paid") return "Paid";
  if (status === "waived") return "Nothing to pay";
  if (received.minor > 0) return `${price(received)} paid`;
  if (status === "pending") return NOT_YET;
  return isPaymentLate(milestone, now) ? "Late" : "To pay";
}

/** What AMPM asks for, in the order of the wedding; null while it is nothing. */
export function milestonesTable(
  milestones: readonly FamilyMilestone[],
  now: Date,
): PdfTable | null {
  if (milestones.length === 0) return null;
  const rows = milestones.map((milestone): PdfRow => {
    const { name, invoice, dueDate, amount } = milestone;
    return {
      cells: [
        name,
        dueDate ? formatDay(dueDate) : NONE,
        amount ? price(amount) : THE_REST,
        standing(milestone, now),
      ],
      ...(invoice ? { detail: `Invoice ${invoice.number}` } : {}),
    };
  });
  return {
    columns: [
      { header: "Milestone", share: 4 },
      { header: "Due", share: 2 },
      { header: "Amount", share: 2, align: "right" },
      { header: "Now", share: 2, align: "right" },
    ],
    rows,
  };
}

/** Every payment AMPM has, the first first, with what it gave back of one. */
export function receivedTable(milestones: readonly FamilyMilestone[]): PdfTable | null {
  const paid = milestones
    .flatMap(({ name, payments }) => payments.map((payment) => ({ name, ...payment })))
    .sort((one, other) => one.paidOn.localeCompare(other.paidOn));
  if (paid.length === 0) return null;
  const rows = paid.map(({ name, paidOn, method, amount, givenBack }): PdfRow => ({
    cells: [formatDay(paidOn), name, METHOD[method], price(amount)],
    ...(givenBack.minor > 0 ? { detail: `${price(givenBack)} given back` } : {}),
  }));
  const kept = add(milestones.map(({ received }) => received));
  return {
    columns: [
      { header: "Paid on", share: 3 },
      { header: "For", share: 3 },
      { header: "How", share: 2 },
      { header: "Amount", share: 2, align: "right" },
    ],
    rows: [...rows, { kind: "total", cells: ["Paid in all", "", "", price(kept)] }],
  };
}
