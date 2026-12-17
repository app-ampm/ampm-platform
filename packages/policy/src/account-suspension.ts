import type { PolicyPrincipal } from "./engine";
import type { FieldGroup } from "./conditions";
import type { StaffRole } from "./roles";

/**
 * The route guard of the two account-suspension routes: the account's billing-field update, the one
 * account grant Finance holds (permission-matrix §5.2, "RU billing"). It admits SA, SM and FA, and
 * `canSuspendClientAccount` then refuses Sales in the service, with a 403.
 *
 * @example
 * \@RequirePermission(SUSPEND_CLIENT_ACCOUNT_GUARD.key, { fields: SUSPEND_CLIENT_ACCOUNT_GUARD.fields })
 */
export const SUSPEND_CLIENT_ACCOUNT_GUARD = {
  key: "crm.accounts.update",
  fields: ["billing"],
} as const satisfies { readonly key: string; readonly fields: readonly FieldGroup[] };

/**
 * Who may suspend a client account and lift the suspension (W3 slice 3b, D-215): the Super Admin and
 * Finance, decided with AMPM. Suspending refuses every login of the account at sign-in and ends their
 * sessions, so it is narrower than updating the account row (SA, SM, and PM on assigned accounts,
 * permission-matrix §5.2), and Finance, who may otherwise change only billing, holds it.
 */
export const SUSPEND_CLIENT_ACCOUNT_ROLES: readonly StaffRole[] = ["SA", "FA"];

/**
 * Whether the principal may suspend a client account or lift its suspension. The API asks it before
 * either move, and the app asks it before offering the action, so the two never disagree.
 *
 * @example
 * if (!canSuspendClientAccount(toPolicyPrincipal(principal))) throw errors.forbidden("…");
 */
export function canSuspendClientAccount(principal: PolicyPrincipal): boolean {
  if (principal.type !== "staff") return false;
  return (principal.roles ?? []).some((role) => SUSPEND_CLIENT_ACCOUNT_ROLES.includes(role));
}
