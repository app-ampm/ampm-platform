import { decideBeforeRead, holdsKey, type Scope } from "@ampm/policy";

import { toPolicyPrincipal, type Principal } from "./principal.types.js";

/**
 * How far a person reads one kind of record over every wedding, whatever route brought them: the scope their query
 * takes (`recordScope`), or null when no role of theirs reads any. A grant on their own weddings needs one to be
 * named before it is decided, so here it answers "assigned" and the query narrows to them.
 *
 * @example
 * const scope = listReach(principal, "projects.wedding_projects.read"); // a Project Manager: "assigned"
 */
export function listReach(principal: Principal, key: string): Scope | null {
  const caller = toPolicyPrincipal(principal);
  const { allowed, scope } = decideBeforeRead(caller, key);
  if (allowed && scope) return scope;
  return holdsKey(caller, key) ? "assigned" : null;
}
