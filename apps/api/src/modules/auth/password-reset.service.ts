import { Inject, Injectable } from "@nestjs/common";
import {
  errors,
  SIGN_IN_ERRORS,
  type Acknowledged,
  type ForgotPasswordRequest,
  type ResetPasswordRequest,
} from "@ampm/core";

import { istDateTime } from "../../common/ist-time.js";
import { AppLogger } from "../../common/logger.service.js";
import { RateLimitStore } from "../../common/rate-limit/rate-limit.store.js";
import { PrismaService } from "../../db/prisma.service.js";
import { ENV, type Env } from "../../env.js";
import { AuthTokenService } from "../../identity/auth-token.service.js";
import { hashPassword } from "../../identity/password-hasher.js";
import { AuditService } from "../../policy/audit.service.js";
import { SessionService } from "../../policy/session.service.js";
import { NotificationService } from "../admin/notification/notification.service.js";
import { CredentialsRepository } from "./credentials.repository.js";

/** Reset links for one account: three an hour, and none while the last one is this fresh. */
const HOUR_MS = 60 * 60 * 1000;
const LINKS_PER_HOUR = 3;
const FRESH_LINK_MS = 2 * 60 * 1000;

/**
 * A forgotten staff password (D-142): an emailed, single-use link valid for 60 minutes sets a new one.
 * - The request answers at once and the lookup and the email happen after it, so neither the answer nor
 *   its timing tells which emails have accounts.
 * - Whoever asks, an account gets few links: a new one retires the last, so asking again and again would
 *   both fill a mailbox and end the link its owner is about to press. The last one sent goes on working.
 * - Only an active account with a confirmed authenticator gets a link: a password alone never opens an
 *   account, so one without an authenticator activates from an invitation instead.
 * - A reset signs out every session and cancels any sign-in already in progress, keeps the
 *   authenticator (the next sign-in still asks for its code), never clears the code-failure count, and
 *   tells the account's email that its password changed (D-274).
 */
@Injectable()
export class PasswordResetService {
  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly credentials: CredentialsRepository,
    private readonly tokens: AuthTokenService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionService,
    private readonly notifications: NotificationService,
    private readonly throttle: RateLimitStore,
    private readonly logger: AppLogger,
  ) {}

  /** Answers at once; an eligible account is emailed its link after the answer has gone. */
  async request(request: ForgotPasswordRequest): Promise<Acknowledged> {
    void this.sendLink(request.email).catch((error: unknown) =>
      this.logger.warn("auth.password_reset_request_failed", { error: String(error) }),
    );
    return { ok: true };
  }

  /** Emails a reset link to an active staff account with a confirmed authenticator, else nothing. */
  private async sendLink(email: string): Promise<void> {
    const user = await this.credentials.findStaffByEmail(email);
    if (user?.status === "active" && user.passwordHash && user.totpSecretEnc) {
      if (!(await this.mayHaveLink(user.id))) return;
      const raw = await this.tokens.issueSignInToken(user.id, "password_reset");
      await this.notifications.queue({
        recipientType: "user",
        recipientId: user.id,
        channel: "email",
        eventType: "auth.password_reset",
        templateKey: "auth.password_reset",
        entityType: "user",
        entityId: user.id,
        variables: {
          name: user.name,
          resetUrl: `${this.env.WEB_APP_URL}/reset-password#token=${encodeURIComponent(raw)}`,
        },
      });
    }
  }

  /** Counts a link for this account; false while its last one is fresh, or once the hour's are spent. */
  private async mayHaveLink(userId: string): Promise<boolean> {
    const fresh = await this.throttle.hit(`auth:password_reset:fresh:${userId}`, FRESH_LINK_MS);
    if (fresh.count > 1) return false;
    const hour = await this.throttle.hit(`auth:password_reset:hour:${userId}`, HOUR_MS);
    if (hour.count > LINKS_PER_HOUR) {
      this.logger.warn("auth.password_reset_limit", { userId });
      return false;
    }
    return true;
  }

  /** Sets the new password with the link's token, then signs out every session of the account. */
  async reset(request: ResetPasswordRequest, now: Date = new Date()): Promise<Acknowledged> {
    const token = await this.tokens.findLiveSignInToken(request.token, "password_reset");
    const user = token ? await this.credentials.findById(token.userId) : null;
    const eligible = user?.userType === "staff" && user.status === "active" && user.totpSecretEnc;
    if (!token || !user || !eligible) {
      throw errors.unauthenticated(SIGN_IN_ERRORS.invalidResetLink);
    }
    if (request.password.trim().toLowerCase() === user.email.toLowerCase()) {
      const message = "Choose a password that is not your email address";
      throw errors.validation([{ path: "password", message }], message);
    }
    const passwordHash = await hashPassword(request.password);
    await this.prisma.$transaction(async (tx) => {
      if (!(await this.tokens.markUsedIfLive(token.id, tx))) {
        throw errors.unauthenticated(SIGN_IN_ERRORS.invalidResetLink);
      }
      await this.credentials.savePassword(user.id, passwordHash, now, tx);
      // A sign-in already past the old password must not finish after the reset.
      await this.tokens.retireSignInTokens(user.id, tx);
      await this.audit.record(
        { action: "update", entityType: "user", entityId: user.id, after: { password: "reset" } },
        tx,
      );
    });
    await this.sessions.revokeAllForUser(user.id, "password_reset", now);
    await this.tellChanged(user, now);
    return { ok: true };
  }

  /** Says the password changed, in case it wasn't them; the new one stands even if the email can't go. */
  private async tellChanged(user: { id: string; name: string }, now: Date): Promise<void> {
    await this.notifications
      .queue({
        recipientType: "user",
        recipientId: user.id,
        channel: "email",
        eventType: "auth.password_changed",
        templateKey: "auth.password_changed",
        entityType: "user",
        entityId: user.id,
        variables: { name: user.name, when: istDateTime(now) },
      })
      .catch((error: unknown) =>
        this.logger.warn("auth.password_changed_notice_failed", { error: String(error) }),
      );
  }
}
