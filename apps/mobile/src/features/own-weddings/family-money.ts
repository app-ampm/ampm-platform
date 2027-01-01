import {
  clientAmount,
  formatAmount,
  formatDay,
  formatNearDay,
  isPaymentLate,
  stillOwed,
  type ClientBudget,
  type FamilyMilestone,
  type FamilyPayments,
} from "@ampm/core";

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

const full = (minor: number): string => formatAmount(clientAmount(minor));

export interface BudgetHeadline {
  /** "₹1,34,00,000", the page's own title. */
  readonly title: string;
  /** "Your whole budget. ₹50,00,000 is paid."; null while nothing is planned or agreed. */
  readonly line: string | null;
}

/**
 * What it comes to, over the page. The whole is the plan, or what they approved once that is more; and what is
 * paid stands alone where neither is as much.
 *
 * @example
 * budgetHeadline(budget, payments).line; // "Your whole budget. ₹50,00,000 is paid."
 */
export function budgetHeadline(
  budget: Pick<ClientBudget, "total" | "showsPlanned">,
  payments: Pick<FamilyPayments, "milestones">,
): BudgetHeadline {
  const { paid, approved, planned } = sumsOf(budget, payments);
  const whole = Math.max(planned, approved);
  if (whole === 0 || whole < paid)
    return { title: paid > 0 ? `${full(paid)} paid` : "Your budget", line: null };
  const what = planned >= approved ? "Your whole budget" : "What you’ve approved so far";
  return {
    title: full(whole),
    line: `${what}. ${paid > 0 ? `${full(paid)} is paid` : "Nothing is paid yet"}.`,
  };
}

/** Gold what is paid, ivory what is asked for, grey what is approved for later, an outline what is still open. */
export type MoneyPartTone = "paid" | "due" | "later" | "open";

export interface MoneyPart {
  readonly tone: MoneyPartTone;
  readonly label: string;
  /** In paise, as every amount: how wide its part of the bar is. */
  readonly value: number;
}

/** "Due by 5 January" while one day holds for all of it and hasn’t passed. */
function dueLabel(milestones: readonly FamilyMilestone[], now: Date): string {
  const asked = milestones.filter(({ status }) => status === "invoiced");
  const days = new Set(asked.map(({ dueDate }) => dueDate));
  const [day] = days;
  const isOne = days.size === 1 && !asked.some((milestone) => isPaymentLate(milestone, now));
  return isOne && day ? `Due by ${formatNearDay(day, now)}` : "Due now";
}

/**
 * The same in parts that never count a rupee twice: paid, due, approved beyond that, and not decided. One there is
 * nothing of is left out.
 */
export function moneyParts(
  budget: Pick<ClientBudget, "total" | "showsPlanned">,
  payments: Pick<FamilyPayments, "milestones">,
  now: Date,
): readonly MoneyPart[] {
  const { paid, due, approved, planned } = sumsOf(budget, payments);
  const asked = paid + due;
  const parts: readonly MoneyPart[] = [
    { tone: "paid", label: "Paid", value: paid },
    { tone: "due", label: dueLabel(payments.milestones, now), value: due },
    {
      tone: "later",
      // All of what they approved while nothing was asked for; from then on only the rest of it, which is less.
      label: asked > 0 ? "Approved, to pay later" : "Approved",
      value: Math.max(0, approved - asked),
    },
    {
      tone: "open",
      label: "Not decided",
      value: Math.max(0, planned - Math.max(approved, asked)),
    },
  ];
  return parts.filter(({ value }) => value > 0);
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

export interface CategoryWords {
  /** At the end of its row: what is planned for it, or what they approved where they don’t see the plan. */
  readonly amount: string;
  /** Under its name: "₹9,80,000 not decided", "Approved". */
  readonly standing: string;
  /** "₹14,20,000 approved of ₹24,00,000 planned", for a screen reader. */
  readonly spoken: string;
}

/**
 * How one category stands, in its row.
 *
 * @example
 * categoryWords(sum, true).standing; // "₹9,80,000 not decided"
 */
export function categoryWords(
  { planned, approved }: CategorySum,
  showsPlanned: boolean,
): CategoryWords {
  const isAgreed = approved.minor > 0;
  const said = isAgreed ? `${full(approved.minor)} approved` : "nothing approved yet";
  if (!showsPlanned)
    return {
      amount: isAgreed ? full(approved.minor) : "Not yet",
      standing: isAgreed ? "Approved" : "Nothing approved yet",
      spoken: said,
    };
  const open = planned.minor - approved.minor;
  // Agreed at more than was planned: the amount beside it is the smaller one, so this says the other.
  const settled = open === 0 ? "Approved" : `${full(approved.minor)} approved`;
  return {
    amount: planned.minor > 0 ? full(planned.minor) : "No amount yet",
    standing: isAgreed
      ? open > 0
        ? `${full(open)} not decided`
        : settled
      : "Nothing approved yet",
    spoken: `${said} of ${full(planned.minor)} planned`,
  };
}
