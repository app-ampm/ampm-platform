import type { BudgetSide } from "@ampm/core";

import { SIDES } from "./conditions";
import { decide, type PolicyPrincipal } from "./engine";
import type { StaffRole } from "./roles";

/** What a member of staff does with the lines of a wedding's budget; `share` is whether the family sees them. */
export type BudgetAction = "create" | "read" | "update" | "delete" | "share";

/** How far a member of staff reaches in one wedding's budget (permission-matrix §5.7), for one action. */
export interface BudgetReach {
  /** Every line, and so what they add up to. */
  readonly all: boolean;
  /** The lines bought from a hotel, or from a vendor, that they reach. */
  readonly sides: readonly BudgetSide[];
}

const LINES = "budget.budget_lines_client_facing";
const COSTS = "budget.budget_lines_internal_cost";

/** Every role the person holds is taken together: the hotel team's lines, and all of their own weddings'. */
function reachBy(principal: PolicyPrincipal, key: string, projectId: string): BudgetReach {
  const all = decide(principal, key, { projectId }).allowed;
  const sides = SIDES.filter((side) => all || decide(principal, key, { projectId, side }).allowed);
  return { all, sides };
}

/**
 * How far this person reaches among the lines of a wedding's budget: what the API narrows its reads by, and
 * what `reachesLine` decides one line with.
 *
 * @example
 * budgetReach({ type: "staff", userId, roles: ["HT"] }, "read", projectId); // { all: false, sides: ["hotel"] }
 */
export const budgetReach = (
  principal: PolicyPrincipal,
  action: BudgetAction,
  projectId: string,
): BudgetReach => reachBy(principal, `${LINES}.${action}`, projectId);

/**
 * The same for what the lines cost AMPM (RESTRICTED-FINANCE): fewer people reach it, and only those who reach
 * all of it are told what it adds up to (AC-07.2).
 *
 * @example
 * if (costReach(principal, "read", projectId).all) return budgetWithCostTotals(lines);
 */
export const costReach = (
  principal: PolicyPrincipal,
  action: "read" | "update",
  projectId: string,
): BudgetReach => reachBy(principal, `${COSTS}.${action}`, projectId);

/**
 * Whether a line bought from this side is within a reach; one bought from neither yet is only within a whole one.
 *
 * @example
 * reachesLine(budgetReach(principal, "update", projectId), line.side);
 */
export const reachesLine = ({ all, sides }: BudgetReach, side: BudgetSide | null): boolean =>
  all || (side !== null && sides.includes(side));

/** Who may correct an amount a family approved (AC-36.2): Finance alone, not even the Super Admin. */
export const CORRECT_APPROVED_AMOUNT_ROLES: readonly StaffRole[] = ["FA"];

/**
 * Whether this person may change an amount a family approved without asking them again. The API asks it
 * before the change, and the app before offering it.
 *
 * @example
 * if (!canCorrectApprovedAmount(toPolicyPrincipal(principal))) throw errors.conflict("…");
 */
export function canCorrectApprovedAmount(principal: PolicyPrincipal): boolean {
  if (principal.type !== "staff") return false;
  return (principal.roles ?? []).some((role) => CORRECT_APPROVED_AMOUNT_ROLES.includes(role));
}
