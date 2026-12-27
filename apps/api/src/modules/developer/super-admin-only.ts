import { errors } from "@ampm/core";

import type { Principal, StaffPrincipal } from "../../policy/principal.types.js";

/**
 * The Developer page is the Super Admin's alone (D-436). The permission says so already, and no custom role can hold it
 * (`isEscalationLocked`); this asks for the system role itself as well, so that neither ever becomes the only lock. To
 * everybody else there is no such page.
 *
 * @example
 * const { userId } = superAdminOnly(principal);
 */
export function superAdminOnly(principal: Principal): StaffPrincipal {
  if (principal.type === "staff" && principal.roles.includes("SA")) return principal;
  throw errors.notFound();
}
