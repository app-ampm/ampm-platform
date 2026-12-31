import { type CanActivate, type ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { errors } from "@ampm/core";
import { decideBeforeRead } from "@ampm/policy";
import type { Request } from "express";

import { AppLogger } from "../common/logger.service.js";
import { requestContext } from "../common/request-context.js";
import {
  CALLER_CHECKED,
  IS_PUBLIC,
  PERMISSION,
  SOCKET_CHECKED,
  type CallerCheck,
  type PermissionRequirement,
} from "./decorators.js";
import { toPolicyPrincipal } from "./principal.types.js";
import { refusalFor } from "./refusal.js";
import { accessTo, targetOf } from "./route-access.js";

/**
 * Step 4: the permission key and its scope, before any data is read (architecture §6). An allowed
 * request carries the scope the grant reached to the repository (step 5); an own-scope grant
 * passes as "own", so the repository reads only the principal's records. A refusal is a 404 unless
 * the principal may read the records the key acts on, then a 403 (test-cases.md, denial semantics).
 * When the only read that shows those records is own-scope ("(o)"), the guard cannot tell before
 * the record is read whether it is the principal's, so the refusal is a 404: denial equals absence
 * (refusalFor). What a limited grant opens is `accessTo`'s to say.
 *
 * A route without a key says why it needs none (`@Public`, `@CallerChecked`, a socket's `@SocketChecked`). One that says
 * nothing is refused, so a route whose author forgot is closed, not open (D-456).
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
    const requirement = this.markOf<PermissionRequirement>(PERMISSION, context);
    if (!requirement) return this.withoutKey(context);
    const principal = requestContext.principal();
    if (!principal) throw errors.unauthenticated();
    const projectId = projectOf(context.switchToHttp().getRequest<Request>(), requirement);
    const caller = toPolicyPrincipal(principal);
    const access = accessTo(caller, requirement, projectId);
    const store = requestContext.get();
    if (access && store) {
      store.access = access;
      return true;
    }
    const refusal = refusalFor(caller, requirement.key, projectId);
    this.logger.info("permission.denied", {
      key: requirement.key,
      reason: decideBeforeRead(caller, requirement.key, targetOf(requirement, projectId)).reason,
      status: refusal.status,
    });
    throw refusal;
  }

  /** The mark on the handler, else on its controller. */
  private markOf<T>(key: string, context: ExecutionContext): T | undefined {
    const places = [context.getHandler(), context.getClass()];
    return this.reflector.getAllAndOverride<T | undefined>(key, places);
  }

  private withoutKey(context: ExecutionContext): true {
    if (this.markOf<boolean>(IS_PUBLIC, context)) return true;
    // A socket's gateway has checked the caller by now (AuthGuard refuses one that doesn't).
    if (context.getType() !== "http" && this.markOf<boolean>(SOCKET_CHECKED, context)) return true;
    const check = this.markOf<CallerCheck>(CALLER_CHECKED, context);
    if (!check) {
      const route = `${context.getClass().name}.${context.getHandler().name}`;
      this.logger.error("permission.route_unmarked", { route });
      throw errors.notFound();
    }
    const principal = requestContext.principal();
    if (!principal) throw errors.unauthenticated();
    const isForThem = principal.type !== "system" && (check.only?.includes(principal.type) ?? true);
    if (!isForThem) throw errors.notFound();
    return true;
  }
}

function projectOf(request: Request, requirement: PermissionRequirement): string | undefined {
  const raw = requirement.projectParam ? request.params[requirement.projectParam] : undefined;
  return typeof raw === "string" ? raw : undefined;
}
