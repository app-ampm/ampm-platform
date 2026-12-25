import {
  formatDay,
  formatShortDay,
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

/* What Finance reads of the payments of every wedding (Admin-Payments, TW-82, D-325). No fetching, no rendering. */

export interface OwedViewOption {
  readonly view: PaymentsView;
  readonly label: string;
}

/** The ways of looking at what is owed, the most pressing first. */
export const OWED_VIEWS: readonly OwedViewOption[] = [
  { view: "late", label: "Late" },
  { view: "soon", label: "Next 30 days" },
  { view: "later", label: "Later" },
  { view: "paid", label: "Paid" },
];

/** What an empty view of what clients owe says, and one of what AMPM owes. */
export const NONE_OWED: Readonly<
  Record<"clients" | "suppliers", Readonly<Record<PaymentsView, string>>>
> = {
  clients: {
    late: "No family is late.",
    soon: "Nothing is due in the next 30 days.",
    later: "Nothing is due after that.",
    paid: "No milestone is paid yet.",
  },
  suppliers: {
    late: "We’re late with nobody.",
    soon: "Nothing is to be paid in the next 30 days.",
    later: "Nothing is to be paid after that.",
    paid: "No invoice is paid yet.",
  },
};

/** How many a view holds. */
export const countIn = (
  views: PaymentsViews | undefined,
  view: PaymentsView,
): number | undefined => {
  if (!views) return undefined;
  return view === "paid" ? views.paid : views[view].count;
};

/** The view a list opens on: what is late, or else the first that holds something still to be paid. */
export const openingView = (views: PaymentsViews | undefined): PaymentsView =>
  (["late", "soon", "later"] as const).find((view) => (views?.[view].count ?? 0) > 0) ?? "late";

/**
 * The view a phone's list opens on. The family that is late the longest stands on the page's gold card, so when no
 * other is late the list goes on to what is due next.
 */
export const phoneOpeningView = (views: PaymentsViews | undefined): PaymentsView => {
  const view = openingView(views);
  if (!views || view !== "late" || views.late.count > 1) return view;
  return openingView({ ...views, late: { ...views.late, count: 0 } });
};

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

function chipOf(item: Owed, paidSoFar: Money, now: Date): PaymentChip {
  if (item.status === "paid") return { label: "Paid", tone: "success" };
  if (isPaymentLate(item, now)) {
    return { label: lateWords(item.dueDate, now) ?? "Late", tone: "danger" };
  }
  if (paidSoFar.minor > 0) return { label: "Part paid", tone: "warning" };
  return { label: "Not paid yet", tone: "warning" };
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
export const milestoneFor = ({ name, invoiceNumber }: DueMilestone): string =>
  invoiceNumber ? `${name}, ${invoiceNumber}` : name;

const dueWords = (dueDate: string | null): string =>
  dueDate ? `due ${formatDay(dueDate)}` : "no day yet";

/** Under a name in a phone's row: what it is for and when. */
export const owedDetail = (what: string, dueDate: string | null, now: Date): string =>
  `${what}, ${dueDate ? `due ${formatShortDay(dueDate, now)}` : "no day yet"}`;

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
