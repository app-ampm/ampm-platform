import { Injectable } from "@nestjs/common";
import { errors, type AccountStandingView } from "@ampm/core";
import { canSuspendClientAccount } from "@ampm/policy";

import { AppLogger } from "../../../common/logger.service.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { AuditService } from "../../../policy/audit.service.js";
import { PrincipalService } from "../../../policy/principal.service.js";
import { type Principal, staffId, toPolicyPrincipal } from "../../../policy/principal.types.js";
import { SessionService } from "../../../policy/session.service.js";
import { NotificationService } from "../../admin/notification/notification.service.js";
import {
  AccountSuspensionRepository,
  type SuspendableAccount,
} from "./account-suspension.repository.js";

/** Why every session of a suspended account's logins ended, in the session audit. */
const SESSIONS_ENDED = "account_suspended";

function toStanding(account: SuspendableAccount): AccountStandingView {
  return {
    id: account.id,
    name: account.name,
    status: account.status,
    isDemo: account.isDemo,
    suspendedAt: account.suspendedAt?.toISOString() ?? null,
    suspendReason: account.suspendReason,
  };
}

/**
 * A client account's suspension and its lifting (W3 slice 3b, Flow 12, D-215), by the Super Admin or
 * Finance alone (`canSuspendClientAccount`). Suspending keeps every record and refuses the account's
 * logins: their sessions end at once, sign-in is refused, and a token issued before is refused on its
 * next request (the principal reads the suspension from the account). Lifting it returns the account to
 * the status it had. Each move is a compare-and-swap with its audit in one transaction; then the
 * account's active logins are told by email (they cannot sign in to read a notice) and its Sales in-app.
 * Every answer is the account's standing alone: Finance may not read the rest of the account (D-267).
 */
@Injectable()
export class AccountSuspensionService {
  constructor(
    private readonly repository: AccountSuspensionRepository,
    private readonly sessions: SessionService,
    private readonly principals: PrincipalService,
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
    private readonly prisma: PrismaService,
    private readonly logger: AppLogger,
  ) {}

  /** Whether the account is paused, since when and why (D-267). */
  async standing(id: string, principal: Principal): Promise<AccountStandingView> {
    this.assertMay(principal);
    return toStanding(await this.require(id));
  }

  async suspend(id: string, reason: string, principal: Principal): Promise<AccountStandingView> {
    const actorId = this.assertMay(principal);
    const account = await this.require(id);
    if (account.isDemo) throw errors.conflict("A demo is ended from its lead, not suspended");
    if (account.status !== "prospect" && account.status !== "active") {
      throw errors.conflict(`A ${account.status} account cannot be suspended`);
    }
    await this.prisma.$transaction(async (tx) => {
      const count = await this.repository.suspend(account, reason, actorId, tx);
      if (count !== 1) throw errors.conflict("The account changed meanwhile; reload it");
      await this.audit.record(
        {
          action: "update",
          entityType: "client_account",
          entityId: id,
          before: { status: account.status },
          after: { status: "suspended", reason },
        },
        tx,
      );
    });
    await this.endSessions(id);
    await this.tell(id, "client_account.suspended", actorId);
    return toStanding(await this.require(id));
  }

  async reinstate(id: string, principal: Principal): Promise<AccountStandingView> {
    const actorId = this.assertMay(principal);
    const account = await this.require(id);
    if (account.status !== "suspended") {
      throw errors.conflict(`A ${account.status} account is not suspended`);
    }
    const to = account.statusBeforeSuspension ?? "active";
    await this.prisma.$transaction(async (tx) => {
      const count = await this.repository.reinstate(id, to, actorId, tx);
      if (count !== 1) throw errors.conflict("The account changed meanwhile; reload it");
      await this.audit.record(
        {
          action: "update",
          entityType: "client_account",
          entityId: id,
          before: { status: "suspended" },
          after: { status: to },
        },
        tx,
      );
    });
    for (const userId of await this.repository.clientUserIds(id)) {
      this.principals.invalidateEntitlements(userId);
    }
    await this.tell(id, "client_account.reinstated", actorId);
    return toStanding(await this.require(id));
  }

  private async require(id: string): Promise<SuspendableAccount> {
    const account = await this.repository.findAccount(id);
    if (!account) throw errors.notFound("No such account");
    return account;
  }

  /** The Super Admin and Finance alone (D-215); anyone else who reached the route is refused. */
  private assertMay(principal: Principal): string {
    if (!canSuspendClientAccount(toPolicyPrincipal(principal))) {
      throw errors.forbidden("Only the Super Admin or Finance can suspend a client account");
    }
    return staffId(principal);
  }

  /**
   * Ends every session of the account's logins and drops their cached entitlements, so the next
   * request re-reads the suspension. A failure is logged, not thrown: the suspension is committed, and
   * the principal refuses the account's tokens whatever their sessions' state.
   */
  private async endSessions(accountId: string): Promise<void> {
    for (const userId of await this.repository.clientUserIds(accountId)) {
      this.principals.invalidateEntitlements(userId);
      try {
        await this.sessions.revokeAllForUser(userId, SESSIONS_ENDED);
      } catch (error) {
        this.logger.warn("crm.account.session_revoke_failed", { accountId, error: String(error) });
      }
    }
  }

  /**
   * The account's active logins by WhatsApp or email (`<key>`, D-244), its Sales in-app (`<key>.sales`).
   * Never thrown.
   */
  private async tell(accountId: string, key: string, actorId: string): Promise<void> {
    try {
      for (const login of await this.repository.activeLogins(accountId)) {
        await this.notifications.queue({
          recipientType: "user",
          recipientId: login.id,
          // WhatsApp when the client opted in and it can go; email otherwise (D-244).
          channel: "whatsapp",
          eventType: key,
          templateKey: key,
          entityType: "client_account",
          entityId: accountId,
          variables: { name: login.name },
        });
      }
      const salesIds = await this.repository.salesUserIds(accountId);
      for (const salesId of salesIds.filter((id) => id !== actorId)) {
        await this.notifications.queue({
          recipientType: "user",
          recipientId: salesId,
          channel: "in_app",
          eventType: `${key}.sales`,
          templateKey: `${key}.sales`,
          entityType: "client_account",
          entityId: accountId,
        });
      }
    } catch (error) {
      this.logger.warn("crm.account.suspension_notice_failed", { key, error: String(error) });
    }
  }
}
