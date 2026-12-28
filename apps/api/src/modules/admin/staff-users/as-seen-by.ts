import type { StaffUserView } from "@ampm/core";
import { decide } from "@ampm/policy";

import { toPolicyPrincipal, type Principal } from "../../../policy/principal.types.js";

/**
 * A person of the team as this reader may see them. Everyone on the team finds a colleague's name, role, email and
 * phone; when they last signed in, and whether they do so with a code, are only for whoever looks after the logins.
 *
 * @example
 * return asSeenBy(principal, await this.users.get(id));
 */
export function asSeenBy(principal: Principal, user: StaffUserView): StaffUserView {
  const { allowed } = decide(toPolicyPrincipal(principal), "admin.staff_users.update");
  if (allowed) return user;
  const { mfaEnabled: _mfaEnabled, lastLoginAt: _lastLoginAt, ...colleague } = user;
  return colleague;
}
