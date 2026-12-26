import { createParamDecorator, type ExecutionContext, SetMetadata } from "@nestjs/common";
import type { Check, FieldGroup, Subject } from "@ampm/policy";

import { type Access, requestContext } from "../common/request-context.js";
import type { AuditAction } from "../generated/prisma/client.js";
import type { Principal } from "./principal.types.js";

export const IS_PUBLIC = "ampm:public";
export const PERMISSION = "ampm:permission";
export const AUDITED = "ampm:audited";

/** No principal needed: health checks, public website data, webhooks (which verify a signature instead). */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const SOCKET_CHECKED = "ampm:socket-checked";

/**
 * A WebSocket gateway that checks its own callers: the token at the handshake and again on every event,
 * as the HTTP AuthGuard does for a request (D-221). The AuthGuard refuses every socket event of a
 * gateway without it, so a new gateway is closed until it does those checks.
 */
export const SocketChecked = () => SetMetadata(SOCKET_CHECKED, true);

export interface PermissionRequirement {
  readonly key: string;
  /** The route parameter that names the project the action targets (for `:assigned` grants). */
  readonly projectParam?: string | undefined;
  /**
   * The only fields the action changes, when a grant is limited to some (Finance's "RU status" on
   * subscriptions): the guard decides with them as facts, so a field-limited grant can pass.
   */
  readonly fields?: readonly FieldGroup[] | undefined;
  /**
   * The subject a limited grant may reach here (the Hotel team's "CRU hotel services"). Declare it only
   * when the handler narrows to `access.subject`: the guard then lets such a grant through and sets it, and
   * a caller whose grant reaches every record passes without it.
   */
  readonly subject?: Subject | undefined;
  /**
   * Records of several subjects on one route (the items of a closing list): a grant limited to any of these may pass.
   * Declare it only when the handler asks for each record whether the caller has it (`mayOnClosing`).
   */
  readonly subjects?: readonly Subject[] | undefined;
  /**
   * A grant limited to what hotels sell, or to what vendors do (the Hotel team's "RU hotel lines"), may pass
   * here. Declare it only when the handler narrows to the caller's own sides (`budgetReach`), so they reach
   * those lines and no others. A caller whose grant reaches every record passes without it.
   */
  readonly sided?: boolean | undefined;
  /**
   * The route names no wedding: a list, a record found by its own id, or creating a wedding. A grant that
   * reaches only the caller's own weddings then passes with the scope `assigned`. Declare it only when the
   * handler narrows to that scope (`recordScope`), so the caller reads their weddings' records and no
   * others, or puts them on the wedding it creates.
   */
  readonly acrossProjects?: boolean | undefined;
  /**
   * Moments the handler finds out for itself before it answers (a guest who is checking in, the Super Admin's own
   * way): a grant that needs one of them passes here. Declare one only when the handler then decides with what it
   * found (`identityWay`), since the guard has not seen it.
   */
  readonly checks?: readonly Check[] | undefined;
}

/**
 * Step 4: the permission key a handler needs, checked by PermissionGuard before any data is read.
 * A principal who may not see the records answers 404, as for a missing record; one who may see
 * them but not act answers 403 (architecture §6, denial equals absence). One who sees only its own
 * records ("(o)") answers 404 too: before the record is read, the guard cannot tell it is theirs.
 *
 * @example
 * \@RequirePermission("tasks.incidents.read", { projectParam: "projectId" })
 */
export const RequirePermission = (key: string, options: Omit<PermissionRequirement, "key"> = {}) =>
  SetMetadata(PERMISSION, { key, ...options } satisfies PermissionRequirement);

/** The principal of the current request, for handlers. */
export const CurrentPrincipal = createParamDecorator(
  (_data: unknown, _context: ExecutionContext): Principal => {
    const principal = requestContext.principal();
    if (!principal) throw new Error("CurrentPrincipal used on a route without authentication");
    return principal;
  },
);

/**
 * What PermissionGuard allowed on this route, for the repository scope (step 5).
 *
 * @example
 * list(\@CurrentPrincipal() principal: Principal, \@CurrentAccess() access: Access) {
 *   return this.notes.list(recordScope(principal, access.scope));
 * }
 */
export const CurrentAccess = createParamDecorator(
  (_data: unknown, _context: ExecutionContext): Access => {
    const access = requestContext.access();
    if (!access) throw new Error("CurrentAccess used on a route without @RequirePermission");
    return access;
  },
);

export interface AuditedOptions {
  readonly entityType: string;
  /**
   * The audit action. Defaults from the HTTP method (POST→create, PUT/PATCH→update, DELETE→delete);
   * pass it explicitly for approve, share or export, which no method implies.
   */
  readonly action?: AuditAction | undefined;
  /** Dot-path to the entity's uuid in the handler's return value; defaults to `id`. */
  readonly entityIdPath?: string | undefined;
  /** Route parameter holding the entity's uuid, used when the response carries no id (e.g. a DELETE). */
  readonly entityIdParam?: string | undefined;
}

/**
 * How a mutating handler declares its §9 audit: the backstop interceptor records it, its service
 * audits it in a transaction, or it is an explicit, reasoned exemption. The audit-coverage test fails
 * CI when a mutating route carries none of these.
 */
export type AuditMarker =
  | ({ readonly kind: "intercept" } & AuditedOptions)
  | { readonly kind: "self" }
  | { readonly kind: "exempt"; readonly reason: string };

/**
 * Step 8 backstop (§9): marks a mutating staff handler so AuditInterceptor writes an audit event from
 * the response. Best-effort — a failed write is logged, not raised — so a mutation whose audit must be
 * guaranteed (finance, identity, role changes) uses @SelfAudited to write it in the same transaction.
 *
 * @example
 * \@Audited({ entityType: "role", entityIdParam: "roleId" })
 */
export const Audited = (options: AuditedOptions) =>
  SetMetadata(AUDITED, { kind: "intercept", ...options } satisfies AuditMarker);

/** Marks a mutating handler whose service writes its own in-transaction audit (the config.set pattern). */
export const SelfAudited = () => SetMetadata(AUDITED, { kind: "self" } satisfies AuditMarker);

/**
 * Marks a mutating handler that is deliberately not audited, with a reason — system
 * housekeeping that is not a §9 internal-user action. The reason keeps the exemption a reviewed choice.
 */
export const AuditExempt = (reason: string) =>
  SetMetadata(AUDITED, { kind: "exempt", reason } satisfies AuditMarker);
