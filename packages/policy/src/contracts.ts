import type { ContractParty } from "@ampm/core";

import { costReach, type BudgetReach } from "./budget";
import { SIDES } from "./conditions";
import { decide, type PolicyPrincipal } from "./engine";
import { canTransition } from "./transitions";

/** What a member of staff does with a wedding's contracts; where one stands is moved with `canMoveContract`. */
export type ContractAction = "create" | "read" | "update";

/** What a member of staff does with what was spent on a line of the budget. */
export type CostEntryAction = "create" | "read" | "update" | "delete";

const WITH_CLIENT = "budget.contracts_client";
const WITH_SUPPLIERS = "budget.contracts_vendors_hotels";
const COST_ENTRIES = "budget.cost_entries";

/**
 * Whose contracts on a wedding this person reaches (permission-matrix §5.7), for one action: the client's, the
 * hotels', the vendors', or none. Every role they hold is taken together. The API narrows its reads by it.
 *
 * @example
 * contractReach({ type: "staff", userId, roles: ["HT"] }, "read", projectId); // ["hotel"]
 */
export function contractReach(
  principal: PolicyPrincipal,
  action: ContractAction,
  projectId: string,
): readonly ContractParty[] {
  const client = decide(principal, `${WITH_CLIENT}.${action}`, { projectId }).allowed;
  const sides = SIDES.filter(
    (side) => decide(principal, `${WITH_SUPPLIERS}.${action}`, { projectId, side }).allowed,
  );
  return client ? ["client", ...sides] : sides;
}

/**
 * Whether this person may move a contract from one status to another (permission-matrix §7): whoever may
 * change that kind of contract, along the moves the table has.
 *
 * @example
 * canMoveContract(principal, { projectId, party: "hotel" }, "sent", "signed"); // true for the Hotel team
 */
export function canMoveContract(
  principal: PolicyPrincipal,
  { projectId, party }: { readonly projectId: string; readonly party: ContractParty },
  from: string,
  to: string,
): boolean {
  return (
    contractReach(principal, "update", projectId).includes(party) &&
    canTransition(principal, "contract", from, to, { projectId }) !== null
  );
}

/**
 * How far this person reaches among the costs written down on a wedding's lines (RESTRICTED-FINANCE). A cost is
 * reached through its line, so someone who may not know what a line costs AMPM reaches none of its entries: the
 * vendor team keeps to what vendors do.
 *
 * @example
 * costEntryReach({ type: "staff", userId, roles: ["HT"] }, "create", projectId); // { all: false, sides: ["hotel"] }
 */
export function costEntryReach(
  principal: PolicyPrincipal,
  action: CostEntryAction,
  projectId: string,
): BudgetReach {
  const key = `${COST_ENTRIES}.${action}`;
  const lines = costReach(principal, "read", projectId);
  const everywhere = decide(principal, key, { projectId }).allowed;
  const all = everywhere && lines.all;
  const sides = lines.sides.filter(
    (side) => everywhere || decide(principal, key, { projectId, side }).allowed,
  );
  return { all, sides };
}
