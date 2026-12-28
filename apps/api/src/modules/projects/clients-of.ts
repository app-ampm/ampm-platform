import type { Access } from "../../common/request-context.js";
import { staffId, type Principal } from "../../policy/principal.types.js";

/**
 * Whose clients someone may make a wedding for: only their own when they reach only their own weddings (a Project
 * Manager), and undefined, anyone's, for whoever reaches every wedding (Sales, the Super Admin).
 *
 * @example
 * await this.accounts.search(words, clientsOf(principal, access));
 */
export function clientsOf(principal: Principal, access: Access): string | undefined {
  return access.scope === "all" ? undefined : staffId(principal);
}
