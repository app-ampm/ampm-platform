import type { PolicyPrincipal } from "./engine";
import type { StaffRole } from "./roles";

/**
 * Who may extend a subscription's end date (TW-14 "Extend end date (SA, audited)", D-216): the Super
 * Admin alone. An extension that carries an expiring subscription past the notice period also moves it
 * back to active, the move permission-matrix §7 line 402 gives SA alone from expiring.
 */
export const EXTEND_SUBSCRIPTION_ROLES: readonly StaffRole[] = ["SA"];

/**
 * Whether the principal may extend a subscription. The API asks it before the extension and the
 * app before offering it, so the two never disagree.
 *
 * @example
 * if (canExtendSubscription(principal)) showExtendAction();
 */
export function canExtendSubscription(principal: PolicyPrincipal): boolean {
  if (principal.type !== "staff") return false;
  return (principal.roles ?? []).some((role) => EXTEND_SUBSCRIPTION_ROLES.includes(role));
}
