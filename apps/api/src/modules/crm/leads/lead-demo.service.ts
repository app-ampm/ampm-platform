import { Injectable } from "@nestjs/common";
import { errors, type LeadDemoGrantRequest, type LeadDemoResponse } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { AddressHolders } from "../../../identity/address-holders.service.js";
import { DemoUserService } from "../../../identity/demo-user.service.js";
import { SessionService } from "../../../policy/session.service.js";
import {
  type DemoAccountRow,
  DemoAccountsRepository,
  type DemoAddresses,
} from "../accounts/demo-accounts.repository.js";
import { DemoEmails } from "./demo-emails.js";
import { DemoOpener } from "./demo-opener.js";
import { isTerminalLead } from "./lead-status.js";
import type { LeadRow } from "./lead-row.js";
import { LeadsRepository } from "./leads.repository.js";

/** The session-revocation reason a revoked demo records. */
const DEMO_ENDED = "demo_revoked";

/**
 * A lead's demo access (TW-11, Flow 1, D-205). The demo opens by itself for whoever confirms their mobile or email on the
 * website (DemoRequestService, D-442); this is what Sales does by hand, for a lead that came another way, didn't get in,
 * or whose demo was closed. Granting opens one demo login and a demo account linked to the lead, which the prospect enters
 * with a code sent to their mobile and email, and emails them the link to it (DemoEmails, D-250); granting again
 * after a revoke reopens the same pair. Revoking disables the login, closes the account and ends its sessions. Convert
 * carries a live demo over to the client (D-208) and calls `endForConvert` for a revoked one, so the lead's link is free
 * for its new client account. Every write is audited (the controller is `@SelfAudited`) and leaves a `demo` activity on
 * the lead's timeline.
 */
@Injectable()
export class LeadDemoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly leads: LeadsRepository,
    private readonly demoAccounts: DemoAccountsRepository,
    private readonly demoUsers: DemoUserService,
    private readonly holders: AddressHolders,
    private readonly opener: DemoOpener,
    private readonly sessions: SessionService,
    private readonly emails: DemoEmails,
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
        email: await this.demoAccounts.emailOf(account.id),
        isSelfOpened: account.isSelfOpened,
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
    const { phone = lead.phone, email = lead.email } = request;
    if (!phone && !email) {
      throw errors.validation([
        { path: "phone", message: "Add the prospect's mobile number or their email" },
      ]);
    }
    const existing = await this.demoAccounts.findForLead(leadId);
    if (existing && existing.status !== "closed") {
      throw errors.conflict("This lead already has a demo");
    }
    await this.runGrant(lead, { phone, email }, existing, actorId);
    await this.emails.granted({ ...lead, email });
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
      await this.opener.recordStatus(account.id, account.status, "closed", tx);
      await this.opener.note(lead.id, actorId, "Demo access revoked", tx);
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
    await this.opener.recordStatus(account.id, account.status, "closed", tx, { leadId: null });
    return account.demoUserId;
  }

  /** After Convert commits: sign the former demo login out everywhere. */
  async endSessions(demoUserId: string): Promise<void> {
    await this.sessions.revokeAllForUser(demoUserId, DEMO_ENDED);
  }

  private async runGrant(
    lead: LeadRow,
    wanted: DemoAddresses,
    existing: DemoAccountRow | null,
    staffId: string,
  ): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        await this.holders.lock([wanted.phone, wanted.email], tx);
        const addresses = await this.freeAddresses(wanted, tx);
        const summary = `Demo access granted to ${[addresses.phone, addresses.email].filter(Boolean).join(" and ")}`;
        await this.opener.open({ lead, addresses, existing, staffId, summary }, tx);
      });
    } catch (error) {
      // The unique `client_accounts.lead_id` trips when two grants race; the read above caught the rest.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw errors.conflict("This lead already has a demo");
      }
      throw error;
    }
  }

  /**
   * What the demo is signed in to with. Sign-in matches an address to exactly one live login, so a mobile somebody else
   * signs in with is refused (D-147), and so is an email when it is all there is; beside a mobile, a taken email is left
   * out and the card shows the demo without it.
   */
  private async freeAddresses(
    { phone, email }: DemoAddresses,
    tx: Prisma.TransactionClient,
  ): Promise<DemoAddresses> {
    if (phone && (await this.holders.byPhone(phone, tx)).length > 0) {
      throw errors.conflict("Another active client or demo login already uses this mobile number");
    }
    const isEmailTaken = email !== null && (await this.holders.byEmail(email, tx)).length > 0;
    if (isEmailTaken && !phone) {
      throw errors.conflict("Another active client or demo login already uses this email");
    }
    return { phone, email: isEmailTaken ? null : email };
  }

  private async requireLead(leadId: string): Promise<LeadRow> {
    const lead = await this.leads.findById(leadId);
    if (!lead) throw errors.notFound("No such lead");
    return lead;
  }
}
