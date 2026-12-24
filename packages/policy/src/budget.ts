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

/** Who decides a change above the higher limit of `weddings.large_changes` (R18): the Super Admin. */
export const DECIDE_VERY_LARGE_CHANGE_ROLES: readonly StaffRole[] = ["SA"];

const holdsAny = (principal: PolicyPrincipal, roles: readonly StaffRole[]): boolean =>
  principal.type === "staff" && (principal.roles ?? []).some((role) => roles.includes(role));

/**
 * Whether this person may put a change this large to a family, or say yes to one they ask for. The API asks it
 * where `needsSuperAdmin` (core) says the change is one, and the app before offering it.
 *
 * @example
 * if (needsSuperAdmin(shift, limits) && !canDecideVeryLargeChange(caller)) throw errors.forbidden("…");
 */
export const canDecideVeryLargeChange = (principal: PolicyPrincipal): boolean =>
  holdsAny(principal, DECIDE_VERY_LARGE_CHANGE_ROLES);

/**
 * Whether this person may change an amount a family approved without asking them again. The API asks it
 * before the change, and the app before offering it.
 *
 * @example
 * if (!canCorrectApprovedAmount(toPolicyPrincipal(principal))) throw errors.conflict("…");
 */
export const canCorrectApprovedAmount = (principal: PolicyPrincipal): boolean =>
  holdsAny(principal, CORRECT_APPROVED_AMOUNT_ROLES);
