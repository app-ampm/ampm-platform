import { can } from "@ampm/policy";

import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { CHECKS } from "./readiness-keys.js";

/**
 * Whether somebody marks the checks of this wedding, by hand or by what stands behind one (matrix §5.6, D-405, D-448).
 *
 * @example
 * mayMarkChecks(principal, projectId); // false for a Vendor Coordinator who isn't on the wedding
 */
export const mayMarkChecks = (principal: Principal, projectId: string): boolean =>
  can(toPolicyPrincipal(principal), `${CHECKS}.update`, { projectId });
