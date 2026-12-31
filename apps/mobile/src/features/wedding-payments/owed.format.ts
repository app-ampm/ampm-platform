import {
  formatDay,
  formatNearDay,
  isPaymentLate,
  stillOwed,
  type DueBill,
  type DueMilestone,
  type Money,
  type PaymentsView,
  type PaymentsViews,
} from "@ampm/core";

import { lateWords } from "@/features/tasks/tasks.format";
import { costText, priceText } from "@/features/wedding-budget/budget.format";

import { SAYS_PAID, THE_REST, type PaymentChip } from "./payments.format";

/* What Finance reads of the payments of every wedding (ADue, TW-82, D-325). No fetching, no rendering. */

/** What the page shows of both lists: what is late or due within 30 days, what is due after that, what is paid. */
export type OwedWhen = "due" | "later" | "paid";

export interface OwedWhenOption {
  readonly value: OwedWhen;
  readonly label: string;
}

/** The most pressing first. */
export const OWED_WHEN: readonly OwedWhenOption[] = [
  { value: "due", label: "Due now" },
  { value: "later", label: "Later" },
  { value: "paid", label: "Paid" },
];

/** What an empty view of what clients owe says, and one of what AMPM owes. */
export const NONE_OWED: Readonly<
  Record<"clients" | "suppliers", Readonly<Record<PaymentsView, string>>>
> = {
  clients: {
    late: "No family is late.",
    soon: "Nothing is due in the next 30 days.",
    later: "Nothing is due after the next 30 days.",
    paid: "No milestone is paid yet.",
  },
  suppliers: {
    late: "We’re late with nobody.",
    soon: "Nothing is to be paid in the next 30 days.",
    later: "Nothing is to be paid after the next 30 days.",
    paid: "No invoice is paid yet.",
  },
};

/** How many both lists hold, of those the reader reads; undefined while none has come. */
export function countOf(
  lists: readonly (PaymentsViews | undefined)[],
  when: OwedWhen,
): number | undefined {
  const known = lists.filter((views) => views !== undefined);
  if (known.length === 0) return undefined;
  return known.reduce((sum, { late, soon, later, paid }) => {
    if (when === "paid") return sum + paid;
    return sum + (when === "later" ? later.count : late.count + soon.count);
  }, 0);
}

/** What the page opens on: what is due now, or what is due later while that is all there is. */
export const openingWhen = (lists: readonly (PaymentsViews | undefined)[]): OwedWhen =>
  (countOf(lists, "due") ?? 0) === 0 && (countOf(lists, "later") ?? 0) > 0 ? "later" : "due";

/** The figures over the lists: what is late, and that with what is due within 30 days. */
export function owedSums({ late, soon }: PaymentsViews): { late: Money; soon: Money; both: Money } {
  return {
    late: late.owed,
    soon: soon.owed,
    both: { ...late.owed, minor: late.owed.minor + soon.owed.minor },
  };
}

interface Owed {
  readonly dueDate: string | null;
  readonly status: DueMilestone["status"] | DueBill["status"];
}

/** Said of nearly every payment to come, so that a row's end leaves it out. */
const NOT_PAID = "Not paid yet";

function chipOf(item: Owed, paidSoFar: Money, now: Date): PaymentChip {
  if (item.status === "paid") return { label: "Paid", tone: "success" };
  if (isPaymentLate(item, now)) {
    return { label: lateWords(item.dueDate, now) ?? "Late", tone: "danger" };
  }
  if (paidSoFar.minor > 0) return { label: "Part paid", tone: "warning" };
  return { label: NOT_PAID, tone: "warning" };
}

/**
 * Where one a client owes stands: a part the family has not been asked for waits for its invoice, late or not.
 *
 * @example
 * dueMilestoneChip(milestone, new Date()); // { label: "Five days late", tone: "danger" }
 */
export function dueMilestoneChip(milestone: DueMilestone, now: Date): PaymentChip {
  const { status, invoiceNumber, received, saidPaidAt } = milestone;
  if (saidPaidAt) return SAYS_PAID;
  const isLate = isPaymentLate(milestone, now);
  if (status === "pending" && invoiceNumber === null && !isLate) {
    return { label: "Not asked for yet", tone: "neutral" };
  }
  return chipOf(milestone, received, now);
}

export const dueBillChip = (bill: DueBill, now: Date): PaymentChip => chipOf(bill, bill.paid, now);

/** What is still to come of a part, or all of it once it is paid; null while nobody has said how much it is. */
export const milestoneAmount = ({ status, amount, received }: DueMilestone): Money | null =>
  status === "paid" ? received : stillOwed(amount, received);

/** What AMPM still has to pay on a bill, or what it came to once it is paid. */
export const billAmount = ({ status, cost, paid }: DueBill): Money =>
  status === "paid" ? cost : (stillOwed(cost, paid) ?? cost);

/** Under a wedding's name: the part, and its invoice once there is one. */
const milestoneFor = ({ name, invoiceNumber }: DueMilestone): string =>
  invoiceNumber ? `${name}, ${invoiceNumber}` : name;

const dueWords = (dueDate: string | null): string =>
  dueDate ? `due ${formatDay(dueDate)}` : "no day yet";

/** The end of a row: that it is late or paid, or the day it is due, over a quieter line. */
export interface OwedEnd {
  readonly mark: PaymentChip;
  readonly note: string | null;
}

/**
 * What stands at the end of a row: "Five days late" over the day it was due, or the day over what is to be known of it.
 *
 * @example
 * owedEnd(chip, "2027-01-22", now); // { mark: { label: "22 January", tone: "info" }, note: "Not asked for yet" }
 */
export function owedEnd(chip: PaymentChip, dueDate: string | null, now: Date): OwedEnd {
  const day = dueDate ? formatNearDay(dueDate, now) : null;
  if (chip.tone === "danger" || chip.tone === "success") {
    return { mark: chip, note: day && `Due ${day}` };
  }
  return {
    mark: { label: day ?? "No day yet", tone: "info" },
    note: chip.label === NOT_PAID ? null : chip.label,
  };
}

/** What a screen reader hears for one row of what clients owe. */
export function dueMilestoneSummary(milestone: DueMilestone, now: Date): string {
  const amount = milestoneAmount(milestone);
  return [
    milestone.wedding.name,
    milestoneFor(milestone),
    dueWords(milestone.dueDate),
    amount ? priceText(amount) : THE_REST,
    dueMilestoneChip(milestone, now).label,
  ].join(", ");
}

/** What a screen reader hears for one row of what AMPM owes. */
export const dueBillSummary = (bill: DueBill, now: Date): string =>
  [
    bill.supplierName,
    `invoice ${bill.number}`,
    bill.wedding.name,
    dueWords(bill.dueDate),
    `we pay ${costText(billAmount(bill))}`,
    dueBillChip(bill, now).label,
  ].join(", ");
