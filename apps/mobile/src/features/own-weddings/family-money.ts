import {
  clientAmount,
  formatAmount,
  formatDay,
  formatLongAmount,
  formatShortAmount,
  stillOwed,
  type ClientBudget,
  type FamilyMilestone,
  type FamilyPayments,
  type Money,
} from "@ampm/core";
import type { SharePart } from "@ampm/ui";

/*
 * What a family's budget comes to, taken with what they pay (CP-24, D-326): the headline, the bar in four parts, and
 * the payment that waits. Worked out from what the server lets them read. No fetching, no rendering.
 */

interface Sums {
  readonly paid: number;
  /** Still to pay on the invoices AMPM has sent. */
  readonly due: number;
  readonly approved: number;
  /** Nothing where AMPM keeps its plan to itself. */
  readonly planned: number;
}

const total = (amounts: readonly number[]): number =>
  amounts.reduce((sum, minor) => sum + minor, 0);

function sumsOf(
  { total: budget, showsPlanned }: Pick<ClientBudget, "total" | "showsPlanned">,
  { milestones }: Pick<FamilyPayments, "milestones">,
): Sums {
  const asked = milestones.filter(({ status }) => status === "invoiced");
  return {
    paid: total(milestones.map(({ received }) => received.minor)),
    due: total(asked.map(({ amount, received }) => stillOwed(amount, received)?.minor ?? 0)),
    approved: budget.approved.minor,
    planned: showsPlanned ? budget.planned.minor : 0,
  };
}

const long = (minor: number): string => formatLongAmount(clientAmount(minor));
const short = (minor: number): string => formatShortAmount(clientAmount(minor));
const full = (minor: number): string => formatAmount(clientAmount(minor));

export interface MoneyHeadline {
  /** "₹50 lakh paid" */
  readonly title: string;
  /** "of ₹1.34 crore planned"; null while nothing is planned or agreed. */
  readonly of: string | null;
}

/**
 * What it comes to in one sentence. The whole is the plan, or what they approved once that is more; and what is
 * paid stands alone where neither is as much.
 *
 * @example
 * moneyHeadline(budget, payments); // { title: "₹50 lakh paid", of: "of ₹1.34 crore planned" }
 */
export function moneyHeadline(
  budget: Pick<ClientBudget, "total" | "showsPlanned">,
  payments: Pick<FamilyPayments, "milestones">,
): MoneyHeadline {
  const { paid, approved, planned } = sumsOf(budget, payments);
  const whole = Math.max(planned, approved);
  const title = paid > 0 ? `${long(paid)} paid` : "Nothing paid yet";
  if (whole === 0 || whole < paid) return { title, of: null };
  return { title, of: `of ${long(whole)} ${planned >= approved ? "planned" : "approved"}` };
}

const part = (key: string, name: string, value: number, tone: SharePart["tone"]): SharePart => ({
  key,
  value,
  tone,
  // Written as the headline above writes it, so one amount never reads as two.
  label: `${name}, ${long(value)}`,
  spoken: `${name}, ${full(value)}`,
});

/** The same in four parts that never count a rupee twice: paid, due now, approved beyond that, and not decided. */
export function moneyParts(
  budget: Pick<ClientBudget, "total" | "showsPlanned">,
  payments: Pick<FamilyPayments, "milestones">,
): readonly SharePart[] {
  const { paid, due, approved, planned } = sumsOf(budget, payments);
  const asked = paid + due;
  // All of what they approved while nothing was asked for; from then on only the rest of it, which is less.
  const later = Math.max(0, approved - asked);
  return [
    part("paid", "Paid", paid, "highlight"),
    part("due", "Due now", due, "brand"),
    part("approved", asked > 0 ? "To pay later" : "Approved", later, "quiet"),
    part("open", "Not decided", Math.max(0, planned - Math.max(approved, asked)), "empty"),
  ];
}

/** The payment that waits for them: the first with an invoice, before one they have said is paid. */
export function waitingPayment(milestones: readonly FamilyMilestone[]): FamilyMilestone | null {
  const asked = milestones.filter(({ status }) => status === "invoiced");
  return asked.find(({ saidPaidAt }) => saidPaidAt === null) ?? asked[0] ?? null;
}

export interface FamilyAccount {
  /** All that AMPM sent an invoice for. */
  readonly billed: number;
  readonly chip: { readonly label: string; readonly tone: "warning" | "success" };
  /** What is still to come, or that nothing is. */
  readonly line: string;
}

/**
 * What a wedding came to for its family, from its invoices; null while there is none.
 *
 * @example
 * familyAccount(milestones)?.chip.label; // "₹21,40,000 left"
 */
export function familyAccount(milestones: readonly FamilyMilestone[]): FamilyAccount | null {
  const sent = milestones.filter(({ status }) => status === "invoiced" || status === "paid");
  if (sent.length === 0) return null;
  const billed = total(sent.map(({ amount }) => amount?.minor ?? 0));
  const left = total(sent.map(({ amount, received }) => stillOwed(amount, received)?.minor ?? 0));
  if (left === 0) {
    const chip = { label: "All paid", tone: "success" } as const;
    return { billed, chip, line: "Every invoice you had is paid." };
  }
  const next = waitingPayment(milestones);
  const due = next?.dueDate ? ` is due ${formatDay(next.dueDate)}` : " is still to pay";
  const chip = { label: `${full(left)} left`, tone: "warning" } as const;
  return { billed, chip, line: `“${next?.name ?? "The last invoice"}”${due}.` };
}

type CategorySum = ClientBudget["byCategory"][number];

export interface CategoryShare {
  /** How long its bar is, from 0 to 1, beside the others'. */
  readonly value: number;
  /** How much of its own plan is approved, from 0 to 1; beside the others where they don't see the plan. */
  readonly ofOwn: number;
  /** Where its planned amount stands on the same scale; absent where they don't see it. */
  readonly mark: number | undefined;
  /** "₹14,20,000 approved of ₹24,00,000 planned" */
  readonly words: string;
}

/**
 * How far each category has come: measured against the largest, so that a longer bar is more money (Portal-Budget),
 * and against its own plan (App-Budget).
 */
export function categoryShares({
  byCategory,
  showsPlanned,
}: Pick<ClientBudget, "byCategory" | "showsPlanned">): (sum: CategorySum) => CategoryShare {
  const most = Math.max(
    1,
    ...byCategory.map(({ planned, approved }) =>
      Math.max(approved.minor, showsPlanned ? planned.minor : 0),
    ),
  );
  return ({ planned, approved }) => ({
    value: approved.minor / most,
    ofOwn: approved.minor / (showsPlanned ? Math.max(1, planned.minor) : most),
    mark: showsPlanned ? planned.minor / most : undefined,
    words: [
      approved.minor > 0 ? `${full(approved.minor)} approved` : "nothing approved yet",
      ...(showsPlanned ? [`of ${full(planned.minor)} planned`] : []),
    ].join(" "),
  });
}

/** An amount short enough for a column, "₹14.2 L", or that there is none yet. */
export const shortOr = ({ minor }: Money, none: string): string =>
  minor > 0 ? short(minor) : none;
