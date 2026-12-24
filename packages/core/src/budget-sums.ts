import type { Money } from "./schemas/common";

/*
 * What a budget adds up to (AC-07.2). The API adds up the lines a reader may see and no others, so a total
 * is always the sum of the lines beside it. Amounts are whole paise, so nothing is lost on the way.
 */

/** The two amounts of a line its family may see; null until there is one. */
export interface PricedLine {
  readonly estimate: Money | null;
  readonly approved: Money | null;
}

/** What the line costs AMPM: never part of anything a client is sent. */
export interface CostedLine extends PricedLine {
  /** What it is expected to cost. */
  readonly cost: Money | null;
}

/** The same with what has been spent on it so far. */
export interface SpentLine extends CostedLine {
  readonly spent: Money;
}

export interface BudgetSum {
  readonly planned: Money;
  readonly approved: Money;
  readonly lines: number;
}

export interface BudgetCostSum {
  /** What AMPM expects to pay for the lines counted. */
  readonly cost: Money;
  /** What AMPM has spent on every line so far, approved or not: money out is out. */
  readonly spent: Money;
  /** What is left of their approved amounts; below zero is a loss. */
  readonly margin: Money;
  /** The same as a part of those amounts, to one decimal; null while there are none. */
  readonly marginPercent: number | null;
  /** Approved lines with no cost yet. They are left out of all three figures, which would flatter them. */
  readonly uncosted: number;
}

const inr = (minor: number): Money => ({ minor, currency: "INR" });
const add = (amounts: readonly (Money | null)[]): number =>
  amounts.reduce((sum, amount) => sum + (amount?.minor ?? 0), 0);

/**
 * What is planned and what is approved over some lines of a budget.
 *
 * @example
 * sumBudget(lines.filter(({ function: at }) => at?.id === sangeet.id)).planned;
 */
export const sumBudget = (lines: readonly PricedLine[]): BudgetSum => ({
  planned: inr(add(lines.map(({ estimate }) => estimate))),
  approved: inr(add(lines.map(({ approved }) => approved))),
  lines: lines.length,
});

/**
 * How far the approved amounts of some lines are above what was planned for the same ones; below zero is a saving. A
 * line nobody approved yet, or that never had a plan, says nothing about it.
 *
 * @example
 * overPlan(lines); // 25,000 rupees over
 */
export const overPlan = (lines: readonly PricedLine[]): Money =>
  inr(
    lines.reduce(
      (sum, { estimate, approved }) =>
        estimate && approved ? sum + approved.minor - estimate.minor : sum,
      0,
    ),
  );

/**
 * How much of a price is left once its cost is paid, as a percentage to one decimal; null when the price is
 * nothing, of which there is no part.
 *
 * @example
 * marginPercent(inr(1_09_40_000_00), inr(89_45_000_00)); // 18.2
 */
export function marginPercent(price: Money, cost: Money): number | null {
  if (price.minor === 0) return null;
  return Math.round(((price.minor - cost.minor) / price.minor) * 1000) / 10;
}

/** What is left of one line's price once its cost is paid; nulls while either is missing. */
export interface LineMargin {
  readonly margin: Money | null;
  readonly marginPercent: number | null;
}

/**
 * One line's margin, on what the family approved or, before they have, on what is planned.
 *
 * @example
 * lineMargin({ estimate: inr(100_00), approved: null, cost: inr(80_00) }); // 20.0 percent
 */
export function lineMargin({ estimate, approved, cost }: CostedLine): LineMargin {
  const price = approved ?? estimate;
  if (price === null || cost === null) return { margin: null, marginPercent: null };
  return { margin: inr(price.minor - cost.minor), marginPercent: marginPercent(price, cost) };
}

/**
 * What AMPM pays and keeps over some lines, on what their family approved. A line that is only planned
 * counts in what was spent and nowhere else: nobody has agreed to its price yet.
 *
 * @example
 * sumBudgetCosts(lines); // { cost, spent, margin, marginPercent: 18.2, uncosted: 0 }
 */
export function sumBudgetCosts(lines: readonly SpentLine[]): BudgetCostSum {
  const agreed = lines.filter(({ approved }) => approved !== null);
  const costed = agreed.filter(({ cost }) => cost !== null);
  const price = inr(add(costed.map(({ approved }) => approved)));
  const cost = inr(add(costed.map((line) => line.cost)));
  return {
    cost,
    spent: inr(add(lines.map(({ spent }) => spent))),
    margin: inr(price.minor - cost.minor),
    marginPercent: marginPercent(price, cost),
    uncosted: agreed.length - costed.length,
  };
}

/**
 * How far what was spent on a line has gone past what it was expected to cost; null while it has not, or
 * while nobody has said what it should cost.
 *
 * @example
 * overspend({ cost: inr(80_000_00), spent: inr(85_000_00) }); // 5,000 rupees
 */
export function overspend({ cost, spent }: Pick<SpentLine, "cost" | "spent">): Money | null {
  return cost !== null && spent.minor > cost.minor ? inr(spent.minor - cost.minor) : null;
}
