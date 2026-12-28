import { Injectable } from "@nestjs/common";
import { errors, SIGN_IN_ERRORS, type DemoEntryRequest, type SignInGrant } from "@ampm/core";

import { AuthTokenService } from "../../identity/auth-token.service.js";
import { CredentialsRepository } from "./credentials.repository.js";
import { SignInGrants, UNREMEMBERED_CLIENT_TOKEN_TTL } from "./sign-in-grant.js";

/**
 * The way from the website into a demo that was just opened (D-442). Whoever typed the code there is given an entry that
 * works once, for a few minutes, and for a demo login alone; the portal exchanges it for a session, so nobody types a
 * second code a moment after the first. The session is the short one of a device that isn't remembered (D-231).
 */
@Injectable()
export class DemoEntryService {
  constructor(
    private readonly tokens: AuthTokenService,
    private readonly credentials: CredentialsRepository,
    private readonly grants: SignInGrants,
  ) {}

  async enter({ entry }: DemoEntryRequest, now: Date = new Date()): Promise<SignInGrant> {
    const refused = errors.unauthenticated(SIGN_IN_ERRORS.demoEntrySpent);
    const live = await this.tokens.findLiveSignInToken(entry, "demo_entry");
    const user = live ? await this.credentials.findById(live.userId) : null;
    if (!live || user?.userType !== "demo" || user.status !== "active") throw refused;
    if (!(await this.tokens.markUsedIfLive(live.id))) throw refused;
    return this.grants.grant(user, now, UNREMEMBERED_CLIENT_TOKEN_TTL);
  }
}
