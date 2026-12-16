import { Inject, Injectable } from "@nestjs/common";
import {
  errors,
  type DemoContactRequest,
  type DemoContactResponse,
  type LeadActivityType,
  type NotificationChannel,
} from "@ampm/core";

import { AppLogger } from "../../../common/logger.service.js";
import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { ENV, type Env } from "../../../env.js";
import { AuditService } from "../../../policy/audit.service.js";
import type { Principal } from "../../../policy/principal.types.js";
import { NotificationService } from "../../admin/notification/notification.service.js";
import { DemoAccountsRepository } from "../accounts/demo-accounts.repository.js";
import { LeadActivitiesRepository } from "./lead-activities.repository.js";
import { isTerminalLead } from "./lead-status.js";
import { type LeadRow, LeadsRepository } from "./leads.repository.js";

/** The notice Sales gets, in-app and by email (its template is in the configuration registry). */
export const DEMO_CONTACT_NOTICE = "crm.demo_contact";
const NOTICE_CHANNELS: readonly NotificationChannel[] = ["in_app", "email"];

/** How each ask lands on the lead's timeline, and how the notice names it. */
const ASKS = {
  call: { activityType: "call_request", label: "for a call" },
  question: { activityType: "demo", label: "a question" },
} as const satisfies Record<string, { activityType: LeadActivityType; label: string }>;

/** The timeline text: what was asked, then the prospect's own words. */
function summaryOf(request: DemoContactRequest): string {
  const lines = [
    request.kind === "call" ? "Asked for a call from the demo." : "Asked from the demo:",
  ];
  if (request.preferredTime) lines.push(`Time that suits: ${request.preferredTime}`);
  if (request.message) lines.push(request.message);
  return lines.join("\n");
}

/**
 * "Talk to AMPM" from the demo (DM-01, Flow 1, D-206). A demo prospect asks for the optional call or
 * asks a question; it becomes an activity on their Sales lead (P-7: nothing a demo user creates reaches
 * anyone but Sales), a lead still at `demo_offered` moves to `demo_accessed`, and the lead's owner (or
 * every Sales Manager, when it has none) is told in-app and by email after commit. Only a demo
 * principal with an open demo reaches it: anyone else gets the 404 of a route that is not there.
 */
@Injectable()
export class DemoContactService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly demoAccounts: DemoAccountsRepository,
    private readonly leads: LeadsRepository,
    private readonly activities: LeadActivitiesRepository,
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async contact(principal: Principal, request: DemoContactRequest): Promise<DemoContactResponse> {
    if (principal.type !== "demo") throw errors.notFound();
    const account = await this.demoAccounts.findOpenForDemoUser(principal.userId);
    const lead = account ? await this.leads.findById(account.leadId) : null;
    if (!lead || isTerminalLead(lead.status)) throw errors.notFound();
    const sentAt = new Date();
    await this.prisma.$transaction(async (tx) => {
      await this.record(tx, lead, principal.userId, request, sentAt);
      await this.markAccessed(tx, lead, principal.userId);
    });
    await this.tell(lead, request);
    return { sentAt: sentAt.toISOString() };
  }

  private async record(
    tx: Prisma.TransactionClient,
    lead: LeadRow,
    demoUserId: string,
    request: DemoContactRequest,
    at: Date,
  ): Promise<void> {
    const activity = await this.activities.create(
      {
        leadId: lead.id,
        activityType: ASKS[request.kind].activityType,
        occurredAt: at,
        userId: demoUserId,
        summary: summaryOf(request),
        questionnaireJson: undefined,
        nextFollowUpAt: null,
      },
      demoUserId,
      tx,
    );
    await this.audit.record(
      {
        action: "create",
        entityType: "lead_activity",
        entityId: activity.id,
        after: { leadId: lead.id, activityType: activity.activityType },
      },
      tx,
    );
  }

  /** The prospect is using the demo: a lead still at `demo_offered` has now accessed it. */
  private async markAccessed(
    tx: Prisma.TransactionClient,
    lead: LeadRow,
    actorId: string,
  ): Promise<void> {
    if (lead.status !== "demo_offered") return;
    await this.leads.update(lead.id, { status: "demo_accessed" }, actorId, tx);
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

  /** After commit, best-effort: a notice that cannot go never undoes the request. */
  private async tell(lead: LeadRow, request: DemoContactRequest): Promise<void> {
    const recipients = lead.ownerUserId ? [lead.ownerUserId] : await this.leads.salesRecipientIds();
    const variables = {
      leadName: lead.name,
      ask: ASKS[request.kind].label,
      link: `${this.env.WEB_APP_URL}/leads/${lead.id}`,
    };
    for (const recipientId of recipients) {
      for (const channel of NOTICE_CHANNELS) {
        await this.notifications
          .queue({
            recipientType: "user",
            recipientId,
            channel,
            eventType: DEMO_CONTACT_NOTICE,
            templateKey: DEMO_CONTACT_NOTICE,
            entityType: "lead",
            entityId: lead.id,
            variables,
          })
          .catch(() => this.logger.warn("crm.demo_contact.notify_failed", { leadId: lead.id }));
      }
    }
  }
}
