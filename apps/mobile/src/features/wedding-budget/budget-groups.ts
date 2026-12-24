import {
  sumBudget,
  sumBudgetCosts,
  type BudgetCostSum,
  type BudgetLineFinanceView,
  type BudgetLineInternalView,
  type BudgetSum,
  type WeddingBudget,
} from "@ampm/core";

import { WHOLE_WEDDING } from "./budget.format";

/*
 * The lines of a budget as the workbook shows them (TW-36): sorted by category or by function, narrowed to
 * those that need something, and each group added up from the lines it shows. No fetching, no rendering.
 */

export type BudgetBy = "category" | "function";
/** Which lines to look at. */
export type BudgetView = "all" | "to_ask" | "waiting" | "approved";

/** What one line costs AMPM, what was spent on it and what it leaves, as someone who may know it reads it. */
export type LineCosts = Pick<
  BudgetLineFinanceView,
  "cost" | "spent" | "contract" | "margin" | "marginPercent"
>;

const NOTHING_SPENT = { minor: 0, currency: "INR" } as const;

export interface BudgetRow {
  readonly line: BudgetLineInternalView;
  /** Null for a line whose cost the reader may not know. */
  readonly costs: LineCosts | null;
}

/** What some lines add up to; the costs only for a reader who may know all of them (AC-07.2). */
export interface RowsSum {
  readonly sum: BudgetSum;
  readonly costs: BudgetCostSum | null;
}

export interface BudgetGroup extends RowsSum {
  readonly key: string;
  readonly name: string;
  readonly rows: readonly BudgetRow[];
}

/**
 * Whether the family can be asked about it now: the team's own, or approved at another amount. While they decide on
 * a vendor's price for it, that is the question (D-332); and a vendor's agreed price changes with its next version.
 */
const isOpen = (line: BudgetLineInternalView): boolean => {
  const { status, estimate, approved, vendorsAsked, vendorProposal } = line;
  if (vendorsAsked.length > 0 || vendorProposal?.isStanding) return false;
  return status === "draft" || (status === "approved" && estimate?.minor !== approved?.minor);
};

/** Whether there is an amount to ask them about. */
export const canBeAsked = (line: BudgetLineInternalView): boolean =>
  isOpen(line) && line.estimate !== null;

const IN_VIEW: Readonly<Record<BudgetView, (line: BudgetLineInternalView) => boolean>> = {
  all: () => true,
  to_ask: isOpen,
  waiting: ({ status, vendorsAsked }) => status === "proposed" || vendorsAsked.length > 0,
  approved: ({ approved }) => approved !== null,
};

/** The lines a chip shows. */
export const rowsInView = (rows: readonly BudgetRow[], view: BudgetView): readonly BudgetRow[] =>
  rows.filter(({ line }) => IN_VIEW[view](line));

/**
 * What these lines add up to.
 *
 * @example
 * sumRows(rows, true).costs?.marginPercent; // 18.2
 */
export function sumRows(rows: readonly BudgetRow[], readsAllCosts: boolean): RowsSum {
  const costed = rows.map(({ line, costs }) => ({
    ...line,
    cost: costs?.cost ?? null,
    spent: costs?.spent ?? NOTHING_SPENT,
  }));
  return { sum: sumBudget(costed), costs: readsAllCosts ? sumBudgetCosts(costed) : null };
}

/** The groups in the budget's own order: categories as AMPM keeps them, functions by day. */
function groupNames(budget: WeddingBudget, by: BudgetBy) {
  if (by === "category")
    return budget.byCategory.map(({ category: { id, name } }) => ({ id, name }));
  return budget.byFunction.map(({ function: at }) => ({
    id: at?.id ?? null,
    name: at?.name ?? WHOLE_WEDDING,
  }));
}

/**
 * The lines under their categories, or under the functions they are for. A group with none of them is left out.
 *
 * @example
 * groupRows(budget, rowsInView(rows, "to_ask"), "function", true);
 */
export function groupRows(
  budget: WeddingBudget,
  rows: readonly BudgetRow[],
  by: BudgetBy,
  readsAllCosts: boolean,
): readonly BudgetGroup[] {
  const keyOf = ({ line }: BudgetRow) =>
    by === "category" ? line.category.id : (line.function?.id ?? null);
  return groupNames(budget, by).flatMap(({ id, name }) => {
    const own = rows.filter((row) => keyOf(row) === id);
    if (own.length === 0) return [];
    return [{ key: id ?? "whole", name, rows: own, ...sumRows(own, readsAllCosts) }];
  });
}
