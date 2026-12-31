import { type CanActivate, type ExecutionContext, Inject, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { errors, UNATTENDED_HEADER } from "@ampm/core";
import type { Request } from "express";

import { requestContext } from "../common/request-context.js";
import { requireSameBrowser } from "../identity/browser-key.js";
import { IDENTITY_ADAPTER, type IdentityAdapter } from "../identity/identity.types.js";
import { IS_PUBLIC, SOCKET_CHECKED } from "./decorators.js";
import { PrincipalService } from "./principal.service.js";
import { SessionService } from "./session.service.js";

/**
 * Steps 1 to 3 for every route that is not @Public(): bearer token → verified identity, in the browser it was made for →
 * principal (with entitlements), placed on the request context for guards, services and logs; then
 * step 3b, the server-side session (SessionService) that expires on idle and revokes on change.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(IDENTITY_ADAPTER) private readonly identity: IdentityAdapter,
    private readonly principals: PrincipalService,
    private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;
    // A socket event has no bearer header: its gateway checks the caller itself, or it is refused.
    if (context.getType() !== "http") {
      if (this.reflector.get<boolean>(SOCKET_CHECKED, context.getClass())) return true;
      throw errors.unauthenticated();
    }
    const request = context.switchToHttp().getRequest<Request>();
    const header = request.header("authorization") ?? "";
    const [scheme, token] = header.split(" ");
    if (scheme?.toLowerCase() !== "bearer" || !token) throw errors.unauthenticated();
    const verified = await this.identity.verifyAccessToken(token);
    requireSameBrowser(verified, request.headers);
    const principal = await this.principals.resolve(verified);
    // Set the principal before touching the session, so the session-create audit has its actor.
    const store = requestContext.get();
    if (store) {
      store.principal = principal;
      store.tokenId = verified.tokenId;
    }
    const isAttended = request.header(UNATTENDED_HEADER) === undefined;
    await this.sessions.check(verified, principal, new Date(), { isAttended });
    return true;
  }
}
