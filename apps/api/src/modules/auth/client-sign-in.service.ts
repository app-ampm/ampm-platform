import { Injectable } from "@nestjs/common";
import {
  errors,
  SIGN_IN_ERRORS,
  type ClientCodeRequest,
  type ClientCodeSent,
  type ClientSignInRequest,
  type SignInGrant,
} from "@ampm/core";

import { AppLogger } from "../../common/logger.service.js";
import { PrismaService } from "../../db/prisma.service.js";
import { DEMO_SETTLED, SelfOpenedDemos } from "../../identity/self-opened-demos.service.js";
import { SessionService } from "../../policy/session.service.js";
import { ClientCodes } from "./client-codes.service.js";
import { ClientLoginsRepository, type CodeLogin } from "./client-logins.repository.js";
import { CLIENT_TOKEN_TTL, SignInGrants, UNREMEMBERED_CLIENT_TOKEN_TTL } from "./sign-in-grant.js";

/** The number or email they typed: the request schema lets exactly one through. */
const typedAddress = ({ phone, email }: ClientCodeRequest): string => phone ?? email ?? "";

/**
 * Client sign-in by a one-time code (D-147). No password and no sign-up: only an active client or demo prospect with
 * exactly that mobile, or that email (D-442), can sign in, and the code goes to both of their addresses. In a demo the
 * prospect opened themselves it goes to the typed one alone, which then keeps the demo (`SelfOpenedDemos`).
 * - Asking for a code answers the same for any address, and writes to nobody but a client. With the code
 *   off screen the answer goes back at once and the lookup and the messages happen after it, as the password
 *   reset does, so not even its timing tells who has an account. While a code may be shown on screen
 *   (temporary, behind the curtain) an account nothing can reach is answered with its code, by design.
 * - Every refusal of a code, an address with no client included, reads the same.
 * - A suspended account (D-215) is told so after a correct code, and no session is granted.
 * - "Remember this device" (D-231) earns the 30-day token; without it the token lasts 12 hours.
 */
@Injectable()
export class ClientSignInService {
  constructor(
    private readonly codes: ClientCodes,
    private readonly logins: ClientLoginsRepository,
    private readonly grants: SignInGrants,
    private readonly selfOpened: SelfOpenedDemos,
    private readonly sessions: SessionService,
    private readonly prisma: PrismaService,
    private readonly logger: AppLogger,
  ) {}

  /** Sends a sign-in code to the client with this mobile or email, if there is exactly one. */
  async requestCode(request: ClientCodeRequest): Promise<ClientCodeSent> {
    await this.codes.allow(typedAddress(request));
    if (this.codes.showsOnScreen()) return this.sendIfClient(request);
    void this.sendIfClient(request).catch((error: unknown) =>
      this.logger.warn("auth.client_code_send_failed", { error: String(error) }),
    );
    return this.codes.nothingSent();
  }

  /** Exchanges the mobile or email and its live code for a client session. */
  async signIn(request: ClientSignInRequest, now: Date = new Date()): Promise<SignInGrant> {
    await this.codes.allowTry(typedAddress(request));
    const login = await this.logins.find(request);
    if (!login) throw errors.unauthenticated(SIGN_IN_ERRORS.invalidClientCode);
    const { user } = login;
    await this.codes.verify({ id: user.id, proves: login.proves }, request.code);
    // Told only to whoever holds the right code, so it says nothing about the address to anyone else.
    if (await this.logins.isSuspended(user.id)) {
      throw errors.unauthenticated(SIGN_IN_ERRORS.accountSuspended);
    }
    await this.settle(login);
    const ttl = request.rememberDevice ? CLIENT_TOKEN_TTL : UNREMEMBERED_CLIENT_TOKEN_TTL;
    return this.grants.grant(user, now, ttl);
  }

  /** The address that was just proved alone keeps the demo; whoever came in by the other one is signed out. */
  private async settle({ user, proves }: CodeLogin): Promise<void> {
    if (!proves) return;
    const isSettled = await this.prisma.$transaction((tx) =>
      this.selfOpened.keepOnly(user.id, proves, tx),
    );
    if (isSettled) await this.sessions.revokeAllForUser(user.id, DEMO_SETTLED);
  }

  private async sendIfClient(request: ClientCodeRequest): Promise<ClientCodeSent> {
    const login = await this.logins.find(request);
    if (!login || !(await this.codes.allowAccount(login.user.id))) return this.codes.nothingSent();
    const { user, phone, email, proves } = login;
    return this.codes.send({ id: user.id, phone, email, proves });
  }
}
