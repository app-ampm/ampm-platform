import { unmetConditions, type ConditionFacts } from "./conditions";
import { decideGrants, type Decision, type Reach, type RoleGrant } from "./evaluate";
import { documentResource } from "./document-keys";
import { isAction, parsePermissionKey, permissionKey, type PermissionKey } from "./keys";
import { MATRIX } from "./matrix";
import { recordRowOf } from "./record-rows";
import { OUTSIDE_KEYS } from "./resources";
import type { PrincipalType, StaffRole } from "./roles";

/**
 * A key granted to one user on one wedding beyond their roles (P-5: identity documents).
 *
 * @example
 * const grant: ExplicitGrant = { key: "guests.identity_documents.read", projectId };
 */
export interface ExplicitGrant {
  /**
   * The key, as §10 spells it or as its base key: a scope suffix or a §10 alias of the same row
   * names the same grant (`guests.identity_documents.read:assigned`, line 609).
   */
  readonly key: string;
  readonly projectId: string;
}

/**
 * What the engine needs to know about the caller. Built by the API from its own records.
 *
 * @example
 * const principal: PolicyPrincipal = { type: "staff", userId, roles: ["PM"], projectIds };
 */
export interface PolicyPrincipal {
  readonly type: PrincipalType;
  readonly userId?: string | undefined;
  readonly roles?: readonly StaffRole[] | undefined;
  /** Projects the principal is an active member of; for a guest token, the wedding of its link. */
  readonly projectIds?: readonly string[] | undefined;
  /** Client accounts a client principal belongs to: "own" is its wedding or account (§6 line 346). */
  readonly accountIds?: readonly string[] | undefined;
  readonly explicitGrants?: readonly ExplicitGrant[] | undefined;
  /**
   * Grants the API resolved from the principal's custom (non-system) roles, keyed by the base key
   * `module.resource.action` (D-036). decide() unions them with the system roles' grants, so a
   * custom role only ever adds grants the matrix already defines. Built with resolveCustomGrants().
   */
  readonly resolvedGrants?: ReadonlyMap<string, readonly RoleGrant[]> | undefined;
}

/**
 * The record or project an action targets, and what the caller knows about it (conditions.ts).
 *
 * @example
 * const target: PolicyTarget = { projectId, ownerId: task.ownerUserId, side: "hotel" };
 */
export interface PolicyTarget extends ConditionFacts {
  readonly projectId?: string | undefined;
  readonly ownerId?: string | undefined;
}

const SYSTEM: Decision = { allowed: true, scope: "all", reason: "system" };
const NO_GRANT: Decision = { allowed: false, reason: "no_grant" };
const byRole = new Map<StaffRole, ReadonlyMap<string, readonly RoleGrant[]>>();

function buildGrants(role: StaffRole): ReadonlyMap<string, readonly RoleGrant[]> {
  const out = new Map<string, RoleGrant[]>();
  for (const row of MATRIX.staff) {
    for (const grant of row.grants[role] ?? []) {
      for (const action of grant.actions) {
        const base = `${row.module}.${row.resource}.${action}`;
        const held = { scope: grant.scope, conditions: grant.conditions };
        out.set(base, [...(out.get(base) ?? []), held]);
      }
    }
  }
  return out;
}

/**
 * Every key a staff role holds, with the scope and conditions of each grant.
 *
 * @example
 * grantsForRole("HT").get("budget.budget_lines_internal_cost.read");
 * // → [{ scope: "all", conditions: [{ kind: "side", anyOf: ["hotel"] }] }]
 */
export function grantsForRole(role: StaffRole): ReadonlyMap<string, readonly RoleGrant[]> {
  const known = byRole.get(role);
  if (known) return known;
  const built = buildGrants(role);
  byRole.set(role, built);
  return built;
}

/**
 * The keys a role holds outright, for `role_permissions`. A conditioned grant ("RU hotel lines")
 * is not a key the role holds by itself, so it is left out: decide() alone evaluates it.
 *
 * @example
 * permissionKeysForRole("PM").includes("projects.wedding_projects.update:assigned"); // true
 */
export function permissionKeysForRole(role: StaffRole): PermissionKey[] {
  return MATRIX.staff.flatMap((row) =>
    (row.grants[role] ?? [])
      .filter((grant) => grant.conditions.length === 0)
      .flatMap((grant) =>
        grant.actions.map((action) => permissionKey(row.module, row.resource, action, grant.scope)),
      ),
  );
}

/** A §10 key named from outside its row's subsection (OUTSIDE_KEYS), as the row's own key. */
function outsideKey(key: string): string | null {
  const name = key.replace(/:(assigned|own)$/, "");
  const named = Object.hasOwn(OUTSIDE_KEYS, name) ? OUTSIDE_KEYS[name] : undefined;
  if (!named) return null;
  const row = MATRIX.staff.find((r) => r.section === named.section && r.label === named.label);
  return row ? `${row.module}.${row.resource}.${named.as}` : null;
}

/**
 * The base key a key decides on: its own, or the §5 row a §10 key stands for, whether §10 names
 * it from another module (OUTSIDE_KEYS) or by another resource name (DOCUMENT_RESOURCES).
 */
function baseKey(key: string): string | null {
  const outside = outsideKey(key);
  if (outside !== null) return outside;
  const parsed = parsePermissionKey(key);
  if (!parsed) return null;
  const { module, action } = parsed;
  const resource = documentResource(module, parsed.resource);
  if (isAction(action)) return `${module}.${resource}.${action}`;
  for (const row of MATRIX.staff) {
    if (row.module !== module) continue;
    const alias = row.aliases.find((a) => a.resource === resource && a.action === action);
    if (alias) return `${module}.${row.resource}.${alias.as}`;
  }
  return null;
}

function reachOf(principal: PolicyPrincipal, target: PolicyTarget): Reach {
  const { projectId, ownerId } = target;
  return {
    assigned: projectId !== undefined && principal.projectIds?.includes(projectId) === true,
    owned: ownerId !== undefined && ownerId === principal.userId,
  };
}

/** A staff principal's grants of a base key: its system roles' (MATRIX) and its custom roles' (D-036). */
function staffGrants(principal: PolicyPrincipal, base: string): RoleGrant[] {
  return [
    ...(principal.roles ?? []).flatMap((role) => grantsForRole(role).get(base) ?? []),
    ...(principal.resolvedGrants?.get(base) ?? []),
  ];
}

/**
 * Whether the principal holds an explicit grant of the key on the wedding (P-5). Both keys are
 * compared by the base key they decide on, so every §10 spelling of the key counts.
 *
 * @example
 * const explicitGrant = holdsExplicitGrant(principal, IDENTITY_READ, doc.projectId);
 * staffReadableClasses(roles, { assigned, explicitGrant, resource: "guests.identity_documents" });
 */
export function holdsExplicitGrant(
  principal: PolicyPrincipal,
  key: string,
  projectId: string | undefined,
): boolean {
  const base = baseKey(key);
  if (base === null || projectId === undefined) return false;
  return (principal.explicitGrants ?? []).some(
    (grant) => grant.projectId === projectId && baseKey(grant.key) === base,
  );
}

/**
 * Step 4 of the pipeline (architecture §6): does the principal hold the key, does its scope reach
 * the target, and do the facts meet the conditions of its cell? Client, guest and demo principals
 * never hold keys; their reach is entitlement and membership (§3, §6), see decideReach().
 *
 * @example
 * decide(principal, "budget.budget_lines_internal_cost.read", { projectId, side: "hotel" });
 */
export function decide(
  principal: PolicyPrincipal,
  key: string,
  target: PolicyTarget = {},
): Decision {
  if (principal.type === "system") return SYSTEM;
  if (principal.type !== "staff") return { allowed: false, reason: "not_staff" };
  const base = baseKey(key);
  if (base === null) return NO_GRANT;
  const grants = staffGrants(principal, base);
  if (grants.length === 0) return NO_GRANT;
  const explicit = holdsExplicitGrant(principal, base, target.projectId);
  return decideGrants(grants, reachOf(principal, target), target, explicit);
}

/**
 * Whether a staff principal holds the key outright, in any scope: one of its system roles' grants or
 * one of its custom roles' resolved grants, with no conditions. Unlike decide(), it ignores the target
 * and the scope, so a project manager "holds" `crm.accounts.update` (their weddings' accounts) though
 * can() refuses it with no project; and it skips a conditioned grant, which only decide() can weigh
 * against a target. For showing an area whose records the person can reach some of; an action on a
 * record still asks can() (D-164). For system roles it answers exactly as the keys of
 * permissionKeysForRole() do, whether written as the key or narrowed to a scope.
 *
 * @example
 * holdsKey({ type: "staff", roles: ["PM"] }, "consultancy.enquiries.read"); // true (assigned only)
 * holdsKey({ type: "staff", roles: [], resolvedGrants }, "crm.leads.read"); // from a custom role
 */
export function holdsKey(principal: PolicyPrincipal, key: string): boolean {
  if (principal.type !== "staff") return false;
  const base = baseKey(key);
  if (base === null) return false;
  return staffGrants(principal, base).some((grant) => grant.conditions.length === 0);
}

/**
 * Step 4 as the guard runs it, before the record is read (architecture §6): decide() on what the
 * route names, the project. An own-scope grant cannot be checked yet, because the owner is on the
 * record, so it passes as scope "own" and the repository reads only the principal's own records;
 * someone else's is then absent, a 404 (permission-matrix §5 legend, "(o)"). Only an owner the
 * caller does not know passes so: one it names (`ownerId`) is decided as named, by decide().
 *
 * @example
 * const decision = decideBeforeRead(principal, "tasks.tasks.read", { projectId });
 * if (decision.allowed) repository.list(scopeFor(principal, decision.scope));
 */
export function decideBeforeRead(
  principal: PolicyPrincipal,
  key: string,
  target: PolicyTarget = {},
): Decision {
  const decision = decide(principal, key, target);
  if (decision.allowed || target.ownerId !== undefined || principal.userId === undefined) {
    return decision;
  }
  const asOwner = decide(principal, key, { ...target, ownerId: principal.userId });
  return asOwner.allowed ? { ...asOwner, scope: "own" } : decision;
}

/**
 * The read key of the record a key acts on (record-rows.ts recordRowOf): its own row's, its
 * table's for a class of a record's columns, the record's for a decision no role reads; null for a
 * key that names no row or a decision on no one row's record. A principal who holds it may see the
 * records, so a refused action on them is a 403, not a 404 (test-cases.md line 213).
 *
 * @example
 * readKeyFor("tasks.incidents.update:assigned"); // "tasks.incidents.read"
 * readKeyFor("projects.close:assigned"); // "projects.wedding_projects.read"
 */
export function readKeyFor(key: string): string | null {
  const base = baseKey(key);
  if (base === null) return null;
  const name = base.slice(0, base.lastIndexOf("."));
  const row = MATRIX.staff.find((r) => `${r.module}.${r.resource}` === name);
  const record = row ? recordRowOf(row) : null;
  return record ? `${record.module}.${record.resource}.read` : null;
}

/**
 * decide(), as a boolean.
 *
 * @example
 * if (!can(principal, "admin.roles.update")) throw errors.forbidden();
 */
export function can(principal: PolicyPrincipal, key: string, target?: PolicyTarget): boolean {
  return decide(principal, key, target).allowed;
}

/**
 * holdsKey for records about something: whether a staff principal holds the key in any scope for a
 * target with these facts, through a grant with no conditions or one whose every condition the facts
 * meet. For showing an area a subject-limited grant opens: Hotel's live chat reaches hotel
 * conversations only, so it holds the chat key for `{ subjects: ["hotel"] }` but not outright (D-223).
 * Like holdsKey it ignores the scope; an action on a record still asks decide().
 *
 * @example
 * holdsKeyFor({ type: "staff", roles: ["HT"] }, "creative.live_chat_conversations_messages.read", {
 *   subjects: ["hotel"],
 * }); // true
 */
export function holdsKeyFor(
  principal: PolicyPrincipal,
  key: string,
  facts: ConditionFacts,
): boolean {
  if (principal.type !== "staff") return false;
  const base = baseKey(key);
  if (base === null) return false;
  return staffGrants(principal, base).some(
    (grant) => unmetConditions(grant.conditions, facts).length === 0,
  );
}
