import { type CanActivate, type ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { errors } from "@ampm/core";
import {
  decideBeforeRead,
  holdsKey,
  holdsKeyFor,
  SIDES,
  type PolicyPrincipal,
  type PolicyTarget,
} from "@ampm/policy";
import type { Request } from "express";

import { AppLogger } from "../common/logger.service.js";
import { type Access, requestContext } from "../common/request-context.js";
import { PERMISSION, type PermissionRequirement } from "./decorators.js";
import { toPolicyPrincipal } from "./principal.types.js";
import { refusalFor } from "./refusal.js";

/**
 * Step 4: the permission key and its scope, before any data is read (architecture §6). An allowed
 * request carries the scope the grant reached to the repository (step 5); an own-scope grant
 * passes as "own", so the repository reads only the principal's records. A refusal is a 404 unless
 * the principal may read the records the key acts on, then a 403 (test-cases.md, denial semantics).
 * When the only read that shows those records is own-scope ("(o)"), the guard cannot tell before
 * the record is read whether it is the principal's, so the refusal is a 404: denial equals absence
 * (refusalFor). A grant limited to a subject passes only where the route says it narrows to that
 * subject, and the access it leaves names the subject; its refusals are 404s for the same reason. One
 * limited to a side (hotel lines, vendor lines) passes the same way on a route that narrows to it. A
 * grant that reaches only the caller's own weddings passes on a route that names none where the route
 * says it narrows to them (`acrossProjects`), and leaves the scope `assigned`. One that needs a moment, such as a
 * guest checking in, passes where the route says it finds that out itself (`checks`).
 *
 * @example
 * // policy.module.ts, after AuthGuard has put the principal on the request context:
 * { provide: APP_GUARD, useClass: PermissionGuard }
 */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly logger: AppLogger,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const requirement = this.reflector.getAllAndOverride<PermissionRequirement | undefined>(
      PERMISSION,
      [context.getHandler(), context.getClass()],
    );
    if (!requirement) return true;
    const principal = requestContext.principal();
    if (!principal) throw errors.unauthenticated();
    const projectId = projectOf(context.switchToHttp().getRequest<Request>(), requirement);
    const caller = toPolicyPrincipal(principal);
    const target = { projectId, fields: requirement.fields, checks: requirement.checks };
    const decision = decideBeforeRead(caller, requirement.key, target);
    const store = requestContext.get();
    if (decision.allowed && decision.scope && store) {
      store.access = { key: requirement.key, scope: decision.scope };
      return true;
    }
    const limited =
      limitedAccess(caller, requirement, target) ??
      sidedAccess(caller, requirement, target) ??
      ownWeddingsAccess(caller, requirement);
    if (limited && store) {
      store.access = limited;
      return true;
    }
    const refusal = refusalFor(caller, requirement.key, projectId);
    this.logger.info("permission.denied", {
      key: requirement.key,
      reason: decision.reason,
      status: refusal.status,
    });
    throw refusal;
  }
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

function projectOf(request: Request, requirement: PermissionRequirement): string | undefined {
  const raw = requirement.projectParam ? request.params[requirement.projectParam] : undefined;
  return typeof raw === "string" ? raw : undefined;
}
