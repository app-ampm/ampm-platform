import type { IncomingHttpHeaders } from "node:http";

import { Inject, Injectable } from "@nestjs/common";
import { errors } from "@ampm/core";

import { requireSameBrowser } from "../../identity/browser-key.js";
import {
  IDENTITY_ADAPTER,
  type IdentityAdapter,
  type VerifiedIdentity,
} from "../../identity/identity.types.js";
import { PrincipalService } from "../../policy/principal.service.js";
import type { Principal } from "../../policy/principal.types.js";
import { SessionService } from "../../policy/session.service.js";

/** A socket's caller: who they are, and the token they connected with. */
export interface SocketCaller {
  readonly principal: Principal;
  readonly identity: VerifiedIdentity;
}

/**
 * A socket's caller, checked as the HTTP AuthGuard checks a request (D-221): the access token's
 * signature and expiry, the user behind it (an inactive or suspended one refused), and the
 * server-side session. Each event the socket sends counts as activity, as a request does; the
 * gateway's timer re-checks with `activity: false`, so an open socket never keeps an idle session.
 */
@Injectable()
export class ChatSocketAuth {
  constructor(
    @Inject(IDENTITY_ADAPTER) private readonly identity: IdentityAdapter,
    private readonly principals: PrincipalService,
    private readonly sessions: SessionService,
  ) {}

  /**
   * The caller of a new socket. The token must be good in the browser that opens it; from then on nobody else is on the
   * socket, so `check` needs no more of its headers.
   */
  async accept(token: unknown, headers: IncomingHttpHeaders): Promise<SocketCaller> {
    if (typeof token === "string") {
      requireSameBrowser(await this.identity.verifyAccessToken(token), headers);
    }
    return this.check(token, true);
  }

  async check(token: unknown, activity: boolean, now = new Date()): Promise<SocketCaller> {
    if (typeof token !== "string" || token.length === 0) throw errors.unauthenticated();
    const identity = await this.identity.verifyAccessToken(token);
    const principal = await this.principals.resolve(identity, now);
    if (principal.type !== "client" && principal.type !== "staff") throw errors.unauthenticated();
    if (activity) await this.sessions.touch(identity, principal, now);
    else if (!(await this.sessions.isLive(identity, principal, now))) {
      throw errors.unauthenticated("This session has ended");
    }
    return { principal, identity };
  }
}
