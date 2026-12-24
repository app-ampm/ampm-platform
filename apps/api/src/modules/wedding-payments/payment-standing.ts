import type { MilestoneStatus } from "@ampm/core";

import { Prisma } from "../../generated/prisma/client.js";
import type { LedgerEntry } from "../crm/ledger/wedding-ledger.js";

const NOTHING = new Prisma.Decimal(0);

type Moved = Pick<LedgerEntry, "amount" | "refundOfPaymentId">;

/**
 * What came in, or went out, on one thing: its payments less what was given back of them.
 *
 * @example
 * movedOn(entries).gte(milestone.amount); // all of it is there
 */
export const movedOn = (entries: readonly Moved[]): Prisma.Decimal =>
  entries.reduce(
    (sum, { amount, refundOfPaymentId }) =>
      refundOfPaymentId === null ? sum.plus(amount) : sum.minus(amount),
    NOTHING,
  );

/**
 * What is still to come in on these, or to go out: of each its amount less what moved on it, and nothing for one
 * with no amount yet or that had more than it asked for.
 *
 * @example
 * stillDue([{ id, amount }], sums); // what the client owes on it
 */
export const stillDue = (
  owed: readonly { readonly id: string; readonly amount: Prisma.Decimal | null }[],
  moved: ReadonlyMap<string, Prisma.Decimal>,
): Prisma.Decimal =>
  owed.reduce((sum, { id, amount }) => {
    const rest = (amount ?? NOTHING).minus(moved.get(id) ?? NOTHING);
    return rest.gt(0) ? sum.plus(rest) : sum;
  }, NOTHING);

/** Where an invoice that went out, or came in, stands once this much of it was paid (permission-matrix §7). */
export function invoiceStanding(
  total: Prisma.Decimal,
  paid: Prisma.Decimal,
): "issued" | "partially_paid" | "paid" {
  if (paid.gte(total)) return "paid";
  return paid.gt(0) ? "partially_paid" : "issued";
}

interface Milestone {
  readonly amount: Prisma.Decimal | null;
  readonly status: MilestoneStatus;
}

/**
 * Where a milestone stands once this much of it was paid. One AMPM let go stays let go, whatever is given back
 * of it.
 *
 * @example
 * milestoneStanding(milestone, received, true); // "invoiced"
 */
export function milestoneStanding(
  { amount, status }: Milestone,
  received: Prisma.Decimal,
  isInvoiced: boolean,
): MilestoneStatus {
  if (status === "waived") return "waived";
  if (amount !== null && received.gte(amount)) return "paid";
  return isInvoiced ? "invoiced" : "pending";
}
