import { Injectable } from "@nestjs/common";
import { errors, type LeadDemoGrantRequest, type LeadDemoResponse } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { DemoUserService } from "../../../identity/demo-user.service.js";
import { AuditService } from "../../../policy/audit.service.js";
import { SessionService } from "../../../policy/session.service.js";
import {
  type DemoAccountRow,
  DemoAccountsRepository,
} from "../accounts/demo-accounts.repository.js";
import { DemoGrantedEmail } from "./demo-granted-email.js";
import { LeadActivitiesRepository } from "./lead-activities.repository.js";
import { isLeadTransitionAllowed, isTerminalLead } from "./lead-status.js";
import { type LeadRow, LeadsRepository } from "./leads.repository.js";

/** The session-revocation reason a revoked demo records. */
const DEMO_ENDED = "demo_revoked";

/** A lead already at or past the demo stage keeps its status when the demo is granted. */
const DEMO_STAGES = new Set(["demo_offered", "demo_accessed"]);

/** What a grant writes, decided before the transaction opens. */
interface GrantPlan {
  readonly lead: LeadRow;
  readonly phone: string;
  readonly existing: DemoAccountRow | null;
  readonly actorId: string;
}

/**
 * A lead's demo access (TW-11 "Grant demo", Flow 1, D-205). Granting opens one demo login (through the
 * kernel's DemoUserService) and a demo account linked to the lead, which the prospect enters with a
 * mobile code, and emails them the link to it (DemoGrantedEmail, D-250); granting again after a revoke reopens the same pair. Revoking disables the login, closes
 * the account and ends its sessions. Convert carries a live demo over to the client (D-208) and calls
 * `endForConvert` for a revoked one, so the lead's link is free for its new client account. Every write is audited here (the controller is `@SelfAudited`) and leaves a `demo`
 * activity on the lead's timeline.
 */
@Injectable()
export class LeadDemoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly leads: LeadsRepository,
    private readonly activities: LeadActivitiesRepository,
    private readonly demoAccounts: DemoAccountsRepository,
    private readonly demoUsers: DemoUserService,
    private readonly sessions: SessionService,
    private readonly audit: AuditService,
    private readonly invitation: DemoGrantedEmail,
  ) {}

  async get(leadId: string): Promise<LeadDemoResponse> {
    await this.requireLead(leadId);
    const account = await this.demoAccounts.findForLead(leadId);
    if (!account) return { demo: null };
    const user = await this.demoUsers.find(account.demoUserId);
    if (!user) return { demo: null };
    return {
      demo: {
        accountId: account.id,
        userId: user.id,
        phone: user.phone,
        status: account.status === "closed" ? "revoked" : "active",
        changedAt: account.updatedAt.toISOString(),
        lastSignInAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
      },
    };
  }

  async grant(
    leadId: string,
    request: LeadDemoGrantRequest,
    actorId: string,
  ): Promise<LeadDemoResponse> {
    const lead = await this.requireLead(leadId);
    if (isTerminalLead(lead.status)) {
      throw errors.conflict("A closed or converted lead cannot be given a demo");
    }
    const phone = request.phone ?? lead.phone;
    if (!phone) {
      throw errors.validation([{ path: "phone", message: "Add the prospect's mobile number" }]);
    }
    const existing = await this.demoAccounts.findForLead(leadId);
    if (existing && existing.status !== "closed") {
      throw errors.conflict("This lead already has a demo");
    }
    if ((await this.demoUsers.countOthersWithPhone(phone, existing?.demoUserId ?? null)) > 0) {
      throw errors.conflict("Another active client or demo login already uses this mobile number");
    }
    await this.runGrant({ lead, phone, existing, actorId });
    await this.invitation.send(lead);
    return this.get(leadId);
  }

  async revoke(leadId: string, actorId: string): Promise<LeadDemoResponse> {
    const lead = await this.requireLead(leadId);
    const account = await this.demoAccounts.findForLead(leadId);
    if (!account || account.status === "closed") {
      throw errors.conflict("This lead has no active demo");
    }
    await this.prisma.$transaction(async (tx) => {
      await this.demoUsers.disable(account.demoUserId, actorId, tx);
      await this.demoAccounts.close(account.id, actorId, tx);
      await this.recordAccountAudit(tx, account.id, account.status, "closed");
      await this.addActivity(tx, lead.id, actorId, "Demo access revoked");
    });
    await this.sessions.revokeAllForUser(account.demoUserId, DEMO_ENDED);
    return this.get(leadId);
  }

  /**
   * Ends a revoked demo inside Convert's transaction and frees the lead link (unique per account), so
   * the new client account can take it. Returns the demo login whose sessions the caller ends after
   * commit, or null when the lead had no demo. A live demo never reaches here: Convert carries it over
   * to the client instead (DemoCarryOverService, D-208).
   */
  async endForConvert(
    leadId: string,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<string | null> {
    const account = await this.demoAccounts.findForLead(leadId, tx);
    if (!account) return null;
    await this.demoUsers.disable(account.demoUserId, actorId, tx);
    await this.demoAccounts.closeAndRelease(account.id, actorId, tx);
    await this.recordAccountAudit(tx, account.id, account.status, "closed", { leadId: null });
    return account.demoUserId;
  }

  /** After Convert commits: sign the former demo login out everywhere. */
  async endSessions(demoUserId: string): Promise<void> {
    await this.sessions.revokeAllForUser(demoUserId, DEMO_ENDED);
  }

  private async runGrant(plan: GrantPlan): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        await this.openDemo(plan, tx);
        await this.moveLeadToDemo(plan, tx);
        await this.addActivity(
          tx,
          plan.lead.id,
          plan.actorId,
          `Demo access granted to ${plan.phone}`,
        );
      });
    } catch (error) {
      // The unique `client_accounts.lead_id` trips when two grants race; the read above caught the rest.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw errors.conflict("This lead already has a demo");
      }
      throw error;
    }
  }

  private async openDemo(plan: GrantPlan, tx: Prisma.TransactionClient): Promise<void> {
    const input = { name: plan.lead.name, phone: plan.phone, actorId: plan.actorId };
    if (plan.existing) {
      await this.demoUsers.reopen(plan.existing.demoUserId, input, tx);
      await this.demoAccounts.reopen(plan.existing.id, plan.phone, plan.actorId, tx);
      await this.recordAccountAudit(tx, plan.existing.id, "closed", "prospect");
      return;
    }
    const demoUserId = await this.demoUsers.open(input, tx);
    const accountId = await this.demoAccounts.create(
      {
        leadId: plan.lead.id,
        name: plan.lead.name,
        demoUserId,
        phone: plan.phone,
        actorId: plan.actorId,
      },
      tx,
    );
    await this.audit.record(
      {
        action: "create",
        entityType: "client_account",
        entityId: accountId,
        after: {
          leadId: plan.lead.id,
          isDemo: true,
          status: "prospect",
          primaryContactUserId: demoUserId,
        },
      },
      tx,
    );
  }

  /** Move the lead to `demo_offered` where the lead machine allows it, giving it an owner if it has none. */
  private async moveLeadToDemo(plan: GrantPlan, tx: Prisma.TransactionClient): Promise<void> {
    const { lead, actorId } = plan;
    const moves =
      !DEMO_STAGES.has(lead.status) && isLeadTransitionAllowed(lead.status, "demo_offered");
    if (!moves) return;
    const ownerUserId = lead.ownerUserId ?? actorId;
    await this.leads.update(lead.id, { status: "demo_offered", ownerUserId }, actorId, tx);
    await this.audit.record(
      {
        action: "update",
        entityType: "lead",
        entityId: lead.id,
        before: { status: lead.status, ownerUserId: lead.ownerUserId },
        after: { status: "demo_offered", ownerUserId },
        maskImages: false,
      },
      tx,
    );
  }

  private recordAccountAudit(
    tx: Prisma.TransactionClient,
    accountId: string,
    from: string,
    to: string,
    extra: Record<string, null> = {},
  ): Promise<void> {
    return this.audit.record(
      {
        action: "update",
        entityType: "client_account",
        entityId: accountId,
        before: { status: from },
        after: { status: to, ...extra },
      },
      tx,
    );
  }

  private async addActivity(
    tx: Prisma.TransactionClient,
    leadId: string,
    actorId: string,
    summary: string,
  ): Promise<void> {
    await this.activities.create(
      {
        leadId,
        activityType: "demo",
        occurredAt: new Date(),
        userId: actorId,
        summary,
        questionnaireJson: undefined,
        nextFollowUpAt: null,
      },
      actorId,
      tx,
    );
  }

  private async requireLead(leadId: string): Promise<LeadRow> {
    const lead = await this.leads.findById(leadId);
    if (!lead) throw errors.notFound("No such lead");
    return lead;
  }
}
