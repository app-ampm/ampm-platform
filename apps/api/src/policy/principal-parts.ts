import { roleFromKey, type StaffRole } from "@ampm/policy";

import type { PrincipalRecord, PrincipalRole } from "./principal.repository.js";

/* What `PrincipalService` takes from a user's record, whoever they are. */

/** Splits held roles into the nine system codes and the custom roles. */
export function splitRoles(held: readonly PrincipalRole[]): {
  roles: StaffRole[];
  customRoles: PrincipalRole[];
} {
  const roles: StaffRole[] = [];
  const customRoles: PrincipalRole[] = [];
  for (const role of held) {
    const code = roleFromKey(role.roleKey);
    // One of the nine only when it is both a known code AND flagged system; a non-system role that
    // reused a reserved key resolves fail-closed through its own grants, never the matrix role's.
    if (code !== undefined && role.isSystem) roles.push(code);
    else customRoles.push(role);
  }
  return { roles, customRoles };
}

/** Who a principal is, whatever they may do. */
export const personOf = (record: PrincipalRecord) => ({
  userId: record.id,
  name: record.name,
  email: record.email,
  phone: record.phone,
  status: record.status,
  lastLoginAt: record.lastLoginAt,
  memberships: record.memberships,
});
