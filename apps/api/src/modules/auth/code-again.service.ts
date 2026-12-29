import { Inject, Injectable } from "@nestjs/common";
import { errors } from "@ampm/core";

import { AppLogger } from "../../common/logger.service.js";
import { ENV, type Env } from "../../env.js";
import { SIGN_IN_KEYS, type SignInKeys } from "../../identity/sign-in-keys.js";
import { matchTotp } from "../../identity/totp.js";
import { AuditService } from "../../policy/audit.service.js";
import { SessionService } from "../../policy/session.service.js";
import { CredentialsRepository } from "./credentials.repository.js";

const wrongCode = (message: string) => errors.validation([{ path: "code", message }], message);

/**
 * The authenticator code asked for once more within a session, before something an open laptop alone must not do: changing
 * the keys of a provider (D-436), or what a colleague may open and how they sign in (D-447). It counts wrong codes with
 * those of the sign-in (D-142): the twentieth in a row locks the account. Only AMPM's own sign-in has a code; the local
 * one of development asks for none.
 *
 * @example
 * const step = await codeAgain.match(userId, body.code);   // refuses a wrong one
 * await tryTheKey();                                       // a try that fails leaves the code good
 * await codeAgain.spend(userId, step);                     // and now it is used
 */
@Injectable()
export class CodeAgain {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(SIGN_IN_KEYS) private readonly keys: SignInKeys,
    private readonly credentials: CredentialsRepository,
    private readonly sessions: SessionService,
    private readonly audit: AuditService,
    private readonly logger: AppLogger,
  ) {}

  isAsked(): boolean {
    return this.env.IDENTITY_PROVIDER === "ampm";
  }

  /** The time step of a right code, null where none is asked for; a wrong one is refused and counted. */
  async match(
    userId: string,
    code: string | undefined,
    now: Date = new Date(),
  ): Promise<number | null> {
    if (!this.isAsked()) return null;
    if (!code) throw wrongCode("Enter the code from your authenticator app");
    const user = await this.credentials.findById(userId);
    const secret = user?.status === "active" ? user.totpSecretEnc : null;
    const step =
      user && secret ? matchTotp(this.keys.box.open(secret), code, now, user.totpLastStep) : null;
    if (step === null) return this.refuse(userId);
    return step;
  }

  /** Uses the code up: it holds for one change. */
  async spend(userId: string, step: number | null): Promise<void> {
    if (step === null) return;
    if (!(await this.credentials.claimStep(userId, step))) {
      throw wrongCode("This code was used already. Wait for the next one");
    }
    await this.credentials.clearCodeFailures(userId);
  }

  private async refuse(userId: string): Promise<never> {
    if (await this.credentials.recordCodeFailure(userId)) {
      await this.sessions.revokeAllForUser(userId, "too_many_wrong_codes");
      await this.audit.record({
        action: "update",
        entityType: "user",
        entityId: userId,
        before: { status: "active" },
        after: { status: "locked", reason: "too_many_wrong_codes" },
      });
      this.logger.warn("auth.account_locked", { userId });
    }
    this.logger.warn("auth.code_again_failed", { userId });
    throw wrongCode("That code isn’t right. Enter the one your app shows now");
  }
}
