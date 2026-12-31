import {
  capitalised,
  clientAmount,
  countWord,
  formatAmount,
  internalAmount,
  type BudgetCostSum,
  type BudgetLineInternalView,
  type BudgetSide,
  type BudgetSum,
  type Money,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

/* What the team reads about a wedding's budget (TW-36, TW-37, Admin-Budget, D-323). No fetching. */

/** The function of a line that is for all of it. */
export const WHOLE_WEDDING = "The whole wedding";

/** What a line that is not there means, or one that is not this person's: the server never says which. */
export const BUDGET_LINE_NOT_FOUND = {
  title: "This line isn’t here",
  description: "It may have been taken off, or it isn’t one you work on.",
} as const;

/** An amount the family may read: "₹12,00,000". */
export const priceText = ({ minor }: Money): string => formatAmount(clientAmount(minor));
/** One of AMPM's own, which stands only where the team alone reads. */
export const costText = ({ minor }: Money): string => formatAmount(internalAmount(minor));
export const percentText = (percent: number): string => `${percent}%`;

/**
 * An amount that is added or taken off: "₹50,000 more", "₹50,000 less".
 *
 * @example
 * shiftText({ minor: -5_000_000, currency: "INR" }); // "₹50,000 less"
 */
export const shiftText = ({ minor, currency }: Money): string =>
  `${priceText({ minor: Math.abs(minor), currency })} ${minor < 0 ? "less" : "more"}`;

export interface LineChip {
  readonly label: string;
  readonly tone: StatusTone;
}

const CHIP: Readonly<Record<BudgetLineInternalView["status"], LineChip>> = {
  draft: { label: "Not asked yet", tone: "neutral" },
  proposed: { label: "With the family", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
  committed: { label: "Under contract", tone: "success" },
  invoiced: { label: "Invoiced", tone: "success" },
  paid: { label: "Paid", tone: "success" },
  closed: { label: "Closed", tone: "neutral" },
};

/** The chip of a line known by its status alone. */
export const lineStatusChip = (status: BudgetLineInternalView["status"]): LineChip => CHIP[status];

/**
 * Where a line stands, on its chip. One they were asked about and did not agree to is the team's again.
 *
 * @example
 * lineChip(line); // { label: "With the family", tone: "warning" }
 */
export function lineChip({ status, asked, vendorsAsked }: BudgetLineInternalView): LineChip {
  if (vendorsAsked.length > 0) return CHIP.proposed;
  if (status === "draft" && asked) return { label: "Not agreed yet", tone: "warning" };
  return CHIP[status];
}

/** Who AMPM buys a line from. */
export const SIDE_NAME: Readonly<Record<BudgetSide, string>> = {
  hotel: "A hotel",
  vendor: "A vendor",
};

/** Whether the family sees a line. */
export const seenWords = ({
  clientVisible,
}: Pick<BudgetLineInternalView, "clientVisible">): string =>
  clientVisible ? "The family sees it" : "Only the team sees it";

/** Under a line's name in the list sorted the other way: what it is for, and that it is kept back. */
export function lineDetail(line: BudgetLineInternalView, by: "category" | "function"): string {
  const about = by === "category" ? (line.function?.name ?? WHOLE_WEDDING) : line.category.name;
  return line.clientVisible ? about : `${about}. ${seenWords(line)}`;
}

/** What a screen reader hears for one line. */
export function lineSummary(line: BudgetLineInternalView, by: "category" | "function"): string {
  const { title, estimate, approved } = line;
  return [
    title,
    lineDetail(line, by),
    estimate ? `planned ${priceText(estimate)}` : "no amount yet",
    approved ? `approved ${priceText(approved)}` : null,
    lineChip(line).label,
  ]
    .filter(Boolean)
    .join(", ");
}

/** "1 line", "12 lines". */
export const linesCount = (count: number): string => (count === 1 ? "1 line" : `${count} lines`);

/** How much of what is planned the family has approved, from nothing to all of it. */
export const approvedShare = ({ planned, approved }: BudgetSum): number =>
  planned.minor === 0 ? 0 : approved.minor / planned.minor;

/** A part of a whole as it is said: "46%". */
export const partWords = (share: number): string => percentText(Math.round(share * 100));

/** What the margin leaves out: approved lines nobody has put a cost on. */
export function uncostedWords({ uncosted }: Pick<BudgetCostSum, "uncosted">): string | null {
  if (uncosted === 0) return null;
  const lines = uncosted === 1 ? "approved line has" : "approved lines have";
  return `${capitalised(countWord(uncosted))} ${lines} no cost yet, so the margin leaves ${uncosted === 1 ? "it" : "them"} out.`;
}

/**
 * Under the margin: what is left of the approved amounts, what was spent so far, and which lines that leaves out.
 *
 * @example
 * marginWords(costs); // ["₹24,00,000, on ₹89,45,000 of cost", "₹12,00,000 spent so far"]
 */
export function marginWords(costs: BudgetCostSum): readonly string[] {
  const { marginPercent, margin, cost, spent } = costs;
  return [
    marginPercent === null ? null : `${costText(margin)}, on ${costText(cost)} of cost`,
    spent.minor > 0 ? `${costText(spent)} spent so far` : null,
    uncostedWords(costs),
  ].filter((words) => words !== null);
}
