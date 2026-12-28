import { Injectable } from "@nestjs/common";

import type { Prisma } from "../../../generated/prisma/client.js";
import { DemoUserService } from "../../../identity/demo-user.service.js";
import { AuditService } from "../../../policy/audit.service.js";
import {
  type DemoAccountRow,
  DemoAccountsRepository,
  type DemoAddresses,
} from "../accounts/demo-accounts.repository.js";
import { LeadActivitiesRepository } from "./lead-activities.repository.js";
import { isLeadTransitionAllowed } from "./lead-status.js";
import type { LeadRow } from "./lead-row.js";
import { LeadsRepository } from "./leads.repository.js";

/** A lead already at or past the demo stage keeps its status when the demo opens. */
const DEMO_STAGES = new Set(["demo_offered", "demo_accessed"]);

/** What opening a demo writes, decided before. */
export interface DemoPlan {
  readonly lead: LeadRow;
  /** What signs in to it; both null for one that is only entered from the website. */
  readonly addresses: DemoAddresses;
  /** The lead's closed demo, which opens again; null for a new one. */
  readonly existing: DemoAccountRow | null;
  /** Who at AMPM opens it; null when the prospect does, whose own login then stands for them. */
  readonly staffId: string | null;
  /** The line on the lead's timeline. */
  readonly summary: string;
}

/**
 * Opens a lead's demo, for the prospect who asked on the website (D-442) and for Sales (D-205): one demo login, one demo
 * account linked to the lead, the lead moved to `demo_offered` and a line on its timeline, audited, in the caller's
 * transaction. Sales owns a lead whose demo it opens; one that opens by itself waits for an owner as any new lead does.
 */
@Injectable()
export class DemoOpener {
  constructor(
    private readonly leads: LeadsRepository,
    private readonly activities: LeadActivitiesRepository,
    private readonly demoAccounts: DemoAccountsRepository,
    private readonly demoUsers: DemoUserService,
    private readonly audit: AuditService,
  ) {}

  /** Opens it; answers the demo login. */
  async open(plan: DemoPlan, tx: Prisma.TransactionClient): Promise<string> {
    const demoUserId = await this.openLogin(plan, tx);
    await this.moveLead(plan.lead, plan.staffId, demoUserId, tx);
    await this.note(plan.lead.id, plan.staffId ?? demoUserId, plan.summary, tx);
    return demoUserId;
  }

  /** Moves the lead to `demo_offered` where its lifecycle allows it; `staffId` takes one that has no owner. */
  async moveLead(
    lead: LeadRow,
    staffId: string | null,
    demoUserId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const moves =
      !DEMO_STAGES.has(lead.status) && isLeadTransitionAllowed(lead.status, "demo_offered");
    if (!moves) return;
    // Only when it takes one: Sales may have given the lead an owner since it was read.
    const isTaken = lead.ownerUserId === null && staffId !== null;
    const patch = { status: "demo_offered" as const, ...(isTaken ? { ownerUserId: staffId } : {}) };
    await this.leads.update(lead.id, patch, staffId ?? demoUserId, tx);
    await this.audit.record(
      {
        action: "update",
        entityType: "lead",
        entityId: lead.id,
        before: { status: lead.status, ownerUserId: lead.ownerUserId },
        after: patch,
        maskImages: false,
      },
      tx,
    );
  }

  /** The prospect is in the demo: a lead still at `demo_offered` has now accessed it. */
  async markAccessed(
    lead: LeadRow,
    demoUserId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    if (lead.status !== "demo_offered") return;
    await this.leads.update(lead.id, { status: "demo_accessed" }, demoUserId, tx);
    await this.audit.record(
      {
        action: "update",
        entityType: "lead",
        entityId: lead.id,
        before: { status: lead.status },
        after: { status: "demo_accessed" },
        maskImages: false,
      },
      tx,
    );
  }

  /** A `demo` line on the lead's timeline, now. */
  async note(
    leadId: string,
    userId: string,
    summary: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await this.activities.create(
      {
        leadId,
        activityType: "demo",
        occurredAt: new Date(),
        userId,
        summary,
        questionnaireJson: undefined,
        nextFollowUpAt: null,
      },
      userId,
      tx,
    );
  }

  private async openLogin(plan: DemoPlan, tx: Prisma.TransactionClient): Promise<string> {
    const { lead, addresses, existing, staffId } = plan;
    const input = { name: lead.name, phone: addresses.phone, actorId: staffId };
    if (existing) {
      const actorId = staffId ?? existing.demoUserId;
      await this.demoUsers.reopen(existing.demoUserId, input, tx);
      await this.demoAccounts.reopen(existing.id, addresses, actorId, tx);
      await this.recordStatus(existing.id, "closed", "prospect", tx);
      return existing.demoUserId;
    }
    const demoUserId = await this.demoUsers.open(input, tx);
    const accountId = await this.demoAccounts.create(
      {
        leadId: lead.id,
        name: lead.name,
        demoUserId,
        ...addresses,
        actorId: staffId ?? demoUserId,
      },
      tx,
    );
    const after = { leadId: lead.id, isDemo: true, status: "prospect" };
    await this.audit.record(
      {
        action: "create",
        entityType: "client_account",
        entityId: accountId,
        after: { ...after, primaryContactUserId: demoUserId },
      },
      tx,
    );
    return demoUserId;
  }

  /** The audit of a demo account that opens again or closes. */
  recordStatus(
    accountId: string,
    from: string,
    to: string,
    tx: Prisma.TransactionClient,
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
}
