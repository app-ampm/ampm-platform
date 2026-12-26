import type { IdentityWay } from "@ampm/core";

import { can, decide, grantsForRole, type ExplicitGrant, type PolicyPrincipal } from "./engine";
import type { StaffRole } from "./roles";

/** The §5.10 row of the guests' identity documents: `${IDENTITY_DOCUMENTS}.read`. */
export const IDENTITY_DOCUMENTS = "guests.identity_documents";

const READ = `${IDENTITY_DOCUMENTS}.read`;

/**
 * What somebody holds on the weddings where the Super Admin let them open identity documents (P-5, D-392): the grant
 * their role's cell asks for ("CRU (a) with explicit grant"). It does nothing for a role whose cell asks for none.
 *
 * @example
 * identityGrants(memberships.filter((m) => m.canReadIdentity).map((m) => m.projectId));
 */
export const identityGrants = (projectIds: readonly string[]): ExplicitGrant[] =>
  projectIds.flatMap((projectId) =>
    ["read", "create", "update"].map((action) => ({
      key: `${IDENTITY_DOCUMENTS}.${action}`,
      projectId,
    })),
  );

/**
 * How this person may open an identity document of a guest of the wedding, or null when they may not (permission-matrix
 * §5.10, P-5): the permission given to them comes first, then a guest who is checking in, and the Super Admin's own way
 * last, since it asks for a reason.
 *
 * @example
 * identityWay(hospitality, { projectId, isCheckingIn: false }); // null
 * identityWay(superAdmin, { projectId, isCheckingIn: true }); // "break_glass"
 */
export function identityWay(
  principal: PolicyPrincipal,
  { projectId, isCheckingIn }: { readonly projectId: string; readonly isCheckingIn: boolean },
): IdentityWay | null {
  if (decide(principal, READ, { projectId }).allowed) return "granted";
  if (isCheckingIn && decide(principal, READ, { projectId, checks: ["check_in"] }).allowed) {
    return "check_in";
  }
  if (decide(principal, READ, { projectId, checks: ["break_glass"] }).allowed) return "break_glass";
  return null;
}

/**
 * Whether one of these roles opens identity documents once the permission is given to its holder. Giving it to anybody
 * else would do nothing.
 *
 * @example
 * mayBeGivenIdentity(["RG"]); // true
 * mayBeGivenIdentity(["CD", "HL"]); // false: Hospitality opens them at check-in, with no permission of its own
 */
export const mayBeGivenIdentity = (roles: readonly StaffRole[]): boolean =>
  roles.some((role) =>
    (grantsForRole(role).get(READ) ?? []).some(({ conditions }) =>
      conditions.some(({ kind }) => kind === "explicit_grant"),
    ),
  );

/**
 * Whether this person decides who opens them, and whether a wedding asks for them at all: whoever changes what a role
 * may do, the Super Admin alone (§5.1 "Roles and permissions").
 */
export const canGiveIdentity = (principal: PolicyPrincipal): boolean =>
  can(principal, "admin.roles.update");
