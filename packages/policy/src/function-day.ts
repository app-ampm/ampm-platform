import type { FunctionReadiness } from "@ampm/core";

import type { PolicyPrincipal } from "./engine";
import { canTransition } from "./transitions";

/** One move of a function on the day of a wedding, and whether today is that function's day (core `isOnItsDay`). */
export interface FunctionDayMove {
  readonly projectId: string;
  readonly from: FunctionReadiness;
  readonly to: FunctionReadiness;
  readonly isItsDay: boolean;
}

/**
 * Whether this person may make the move (§7, function readiness): as the table has it, and Hospitality sets a function
 * live on its day alone, which the table says in words (D-419). The server and the app both ask here.
 *
 * @example
 * canMoveFunction(principal, { projectId, from: "ready", to: "live", isItsDay: true });
 */
export function canMoveFunction(
  principal: PolicyPrincipal,
  { projectId, from, to, isItsDay }: FunctionDayMove,
): boolean {
  const roles =
    to === "live" && from !== "completed" && !isItsDay
      ? principal.roles?.filter((role) => role !== "HL")
      : principal.roles;
  const who = roles === undefined ? principal : { ...principal, roles };
  return canTransition(who, "function_readiness", from, to, { projectId }) !== null;
}
