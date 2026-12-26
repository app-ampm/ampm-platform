import {
  decideBeforeRead,
  holdsKey,
  holdsKeyFor,
  SIDES,
  type PolicyPrincipal,
  type PolicyTarget,
} from "@ampm/policy";

import type { Access } from "../common/request-context.js";
import type { PermissionRequirement } from "./decorators.js";

/** What a route acts on, as far as it is known before anything is read. */
export const targetOf = (
  { fields, checks }: PermissionRequirement,
  projectId: string | undefined,
): PolicyTarget => ({ projectId, fields, checks });

/**
 * What a route's permission opens to a caller at a wedding, before any data is read; null when it opens nothing. A
 * grant limited to a subject passes only where the route says it narrows to that subject, and the access it leaves
 * names the subject. One limited to a side (hotel lines, vendor lines) passes the same way on a route that narrows to
 * it. A grant that reaches only the caller's own weddings passes on a route that names none where the route says it
 * narrows to them (`acrossProjects`), and leaves the scope `assigned`. One that needs a moment, such as a guest checking
 * in, passes where the route says it finds that out itself (`checks`).
 *
 * @example
 * const access = accessTo(toPolicyPrincipal(principal), requirement, projectId);
 * if (!access) throw refusalFor(caller, requirement.key, projectId);
 */
export function accessTo(
  caller: PolicyPrincipal,
  requirement: PermissionRequirement,
  projectId: string | undefined,
): Access | null {
  const { key } = requirement;
  const target = targetOf(requirement, projectId);
  const { allowed, scope } = decideBeforeRead(caller, key, target);
  if (allowed && scope) return { key, scope };
  return (
    limitedAccess(caller, requirement, target) ??
    sidedAccess(caller, requirement, target) ??
    ownWeddingsAccess(caller, requirement)
  );
}

/** The access of a grant that reaches only the subject the route narrows to; null when none does. */
function limitedAccess(
  caller: PolicyPrincipal,
  { key, subject }: PermissionRequirement,
  target: PolicyTarget,
): Access | null {
  if (!subject) return null;
  const { allowed, scope } = decideBeforeRead(caller, key, { ...target, subjects: [subject] });
  return allowed && scope ? { key, scope, subject } : null;
}

/** The access of a grant that reaches one side's records, on a route that narrows to it; or null. */
function sidedAccess(
  caller: PolicyPrincipal,
  { key, sided }: PermissionRequirement,
  target: PolicyTarget,
): Access | null {
  if (sided !== true) return null;
  const scopes = SIDES.flatMap((side) => {
    const { allowed, scope } = decideBeforeRead(caller, key, { ...target, side });
    return allowed && scope ? [scope] : [];
  });
  const scope = scopes.find((reached) => reached === "all") ?? scopes[0];
  return scope ? { key, scope } : null;
}

/**
 * The access of a grant that reaches the caller's own weddings, on a route that narrows to them; or null. One
 * that is also limited to a side passes only where the route narrows to that too.
 */
function ownWeddingsAccess(
  caller: PolicyPrincipal,
  { key, acrossProjects, sided }: PermissionRequirement,
): Access | null {
  if (!acrossProjects) return null;
  const holds =
    holdsKey(caller, key) ||
    (sided === true && SIDES.some((side) => holdsKeyFor(caller, key, { side })));
  return holds ? { key, scope: "assigned" } : null;
}
