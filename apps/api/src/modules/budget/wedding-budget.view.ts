import {
  sumBudget,
  sumBudgetCosts,
  type BudgetLineFinanceView,
  type ChangeLimits,
  type ClientBudget,
  type FamilyBudgetPolicy,
  type PricedLine,
  type WeddingBudget,
  type WeddingBudgetFinance,
} from "@ampm/core";

import type { BudgetLineRow, ClientLineRow } from "./budget-lines.repository.js";
import { toClientLine, toFinanceLine, toTeamLine } from "./budget-lines.view.js";

/*
 * A whole budget and what it adds up to (AC-07.2). Every total is of the lines in the same answer, so a
 * reader who sees some of them is never told the sum of the others.
 */

type Named = ClientBudget["lines"][number]["function"];
interface GroupedLine extends PricedLine {
  readonly category: { readonly id: string; readonly name: string };
  readonly function: Named;
}

/** Lines that share a value, the groups in the order their first line has. */
function groupBy<T>(lines: readonly T[], keyOf: (line: T) => string): T[][] {
  const groups = new Map<string, T[]>();
  for (const line of lines) {
    const group = groups.get(keyOf(line));
    if (group) group.push(line);
    else groups.set(keyOf(line), [line]);
  }
  return [...groups.values()];
}

const byCategory = <T extends GroupedLine>(lines: readonly T[]): T[][] =>
  groupBy(lines, ({ category }) => category.id);

/** Functions by day, and what is for the whole wedding after them. */
function byFunction<T extends GroupedLine>(
  lines: readonly T[],
  days: ReadonlyMap<string, number>,
): T[][] {
  const dayOf = ([line]: T[]) => (line?.function ? (days.get(line.function.id) ?? 0) : Infinity);
  const groups = groupBy(lines, (line) => line.function?.id ?? "");
  return groups.sort((one, other) => {
    const [first, second] = [dayOf(one), dayOf(other)];
    return first === second ? 0 : first - second;
  });
}

/** When each function in these lines is held. */
const daysOf = (rows: readonly ClientLineRow[]): ReadonlyMap<string, number> =>
  new Map(
    rows.flatMap(({ weddingFunction: held }) =>
      held ? [[held.id, held.functionDate.getTime()] as const] : [],
    ),
  );

const totalsOf = <T extends GroupedLine>(
  lines: readonly T[],
  days: ReadonlyMap<string, number>,
) => ({
  total: sumBudget(lines),
  byCategory: byCategory(lines).flatMap((group) =>
    group[0] ? [{ category: group[0].category, ...sumBudget(group) }] : [],
  ),
  byFunction: byFunction(lines, days).flatMap((group) =>
    group[0] ? [{ function: group[0].function, ...sumBudget(group) }] : [],
  ),
});

function costsOf(
  lines: readonly BudgetLineFinanceView[],
  days: ReadonlyMap<string, number>,
): WeddingBudgetFinance["costs"] {
  return {
    total: sumBudgetCosts(lines),
    byCategory: byCategory(lines).flatMap((group) =>
      group[0] ? [{ categoryId: group[0].category.id, ...sumBudgetCosts(group) }] : [],
    ),
    byFunction: byFunction(lines, days).flatMap((group) =>
      group[0] ? [{ functionId: group[0].function?.id ?? null, ...sumBudgetCosts(group) }] : [],
    ),
  };
}

/** The budget for the wedding's own family (CP-24). */
export function toClientBudget(
  rows: readonly ClientLineRow[],
  policy: FamilyBudgetPolicy,
): ClientBudget {
  const lines = rows.map((row) => toClientLine(row, policy));
  return { ...totalsOf(lines, daysOf(rows)), lines, showsPlanned: policy.showsPlanned };
}

/** The budget for the team (TW-36). */
export function toTeamBudget(rows: readonly BudgetLineRow[], limits: ChangeLimits): WeddingBudget {
  const lines = rows.map(toTeamLine);
  return { ...totalsOf(lines, daysOf(rows)), lines, limits };
}

/** The budget with AMPM's costs, and what they add up to for a reader of the whole of it. */
export function toFinanceBudget(
  rows: readonly BudgetLineRow[],
  { limits, readsAll }: { readonly limits: ChangeLimits; readonly readsAll: boolean },
): WeddingBudgetFinance {
  const lines = rows.map(toFinanceLine);
  const days = daysOf(rows);
  const costs = readsAll ? costsOf(lines, days) : null;
  return { ...totalsOf(lines, days), lines, limits, costs };
}
