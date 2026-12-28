import { Injectable } from "@nestjs/common";
import {
  errors,
  type AccountDetailView,
  type AccountListQuery,
  type AccountPage,
  type AccountUpdateRequest,
  type LeadConvertRequest,
  type LeadConvertResponse,
} from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { AuditService } from "../../../policy/audit.service.js";
import { PrincipalService } from "../../../policy/principal.service.js";
import { LeadDemoService } from "../leads/lead-demo.service.js";
import { LeadsRepository } from "../leads/leads.repository.js";
import { AccountInviteService, type MintedInvite } from "./account-invite.service.js";
import { accountPatchOf, beforeImage, withCoupleNaming } from "./account-patches.js";
import { AccountsRepository } from "./accounts.repository.js";
import { toAccountContactView, toAccountDetailView, toAccountView } from "./accounts.view.js";
import {
  buildConvertPlan,
  inviteeOf,
  toAccountData,
  toContactData,
  type ConvertPlan,
} from "./convert-plan.js";
import { type CarriedOverDemo, DemoCarryOverService } from "./demo-carry-over.service.js";

/**
 * What the convert transaction made: a carried-over demo (D-208), or a new account with its invite and
 * the revoked demo login it ended, if any.
 */
type ConvertResult =
  | (CarriedOverDemo & { readonly carriedOver: true })
  | (MintedInvite & {
      readonly carriedOver: false;
      readonly accountId: string;
      readonly endedDemoUserId: string | null;
    });

/** How the converted contact reaches the portal. */
type ConvertDelivery = Pick<LeadConvertResponse, "inviteQueued" | "demoCarriedOver">;

/**
 * Client accounts (Module B CRM, feature 8.2). Convert (TW-11, AC-01.8) turns a lead into a
 * `client_accounts` row with its primary contact and a portal invite, leaving the lead read-only. The
 * `users` row + invite are minted through the kernel identity services (never by writing `users` here —
 * api.md), and the whole conversion is one transaction so an account never exists without its invite.
 * A lead with a live demo carries it over instead (DemoCarryOverService, D-208): the prospect keeps
 * their login and saved hotels, with no invitation. The hub (TW-13) edits the account's details here and
 * its contacts in AccountContactsService; status changes (suspend refuses sign-in) and Finance billing
 * are later increments.
 */
@Injectable()
export class AccountsService {
  constructor(
    private readonly accounts: AccountsRepository,
    private readonly leads: LeadsRepository,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly invites: AccountInviteService,
    private readonly demos: LeadDemoService,
    private readonly carryOver: DemoCarryOverService,
    private readonly principals: PrincipalService,
  ) {}

  async convert(
    leadId: string,
    request: LeadConvertRequest,
    actorId: string,
  ): Promise<LeadConvertResponse> {
    const lead = await this.leads.findById(leadId);
    if (!lead) throw errors.notFound("No such lead");
    if (lead.status === "converted") throw errors.conflict("This lead has already been converted");
    if (lead.status === "closed") throw errors.conflict("A closed lead cannot be converted");

    const plan = buildConvertPlan(leadId, lead, request, actorId);
    const created = await this.runConvert(plan);
    const delivery = await this.afterCommit(plan, created);

    const detail = await this.accounts.findById(created.accountId);
    if (!detail) throw errors.notFound("No such account");
    const primaryContact =
      detail.contacts.find((contact) => contact.userId === created.userId) ?? detail.contacts[0];
    if (!primaryContact) throw new Error("the converted account has no primary contact");
    return {
      account: toAccountView(detail),
      primaryContact: toAccountContactView(primaryContact),
      ...delivery,
    };
  }

  /**
   * After commit: a carried-over login drops its cached demo entitlements so its next request is a
   * client's; otherwise the revoked demo's sessions end and the invite goes out, best-effort.
   */
  private async afterCommit(plan: ConvertPlan, created: ConvertResult): Promise<ConvertDelivery> {
    if (created.carriedOver) {
      this.principals.invalidateEntitlements(created.userId);
      if (created.endsSessions) await this.demos.endSessions(created.userId);
      return { inviteQueued: false, demoCarriedOver: true };
    }
    if (created.endedDemoUserId) await this.demos.endSessions(created.endedDemoUserId);
    const inviteQueued = await this.invites.send(inviteeOf(plan), created);
    return { inviteQueued, demoCarriedOver: false };
  }

  private async runConvert(plan: ConvertPlan): Promise<ConvertResult> {
    try {
      return await this.prisma.$transaction((tx) => this.convertInTransaction(plan, tx));
    } catch (error) {
      // The unique `client_accounts.lead_id` trips when the same lead is converted concurrently; the
      // status guard catches the sequential case, this catches the race. (A duplicate contact email is
      // already a 409 thrown by the identity services, so it is not a PrismaClientKnownRequestError.)
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw errors.conflict("This lead has already been converted");
      }
      throw error;
    }
  }

  private async convertInTransaction(
    plan: ConvertPlan,
    tx: Prisma.TransactionClient,
  ): Promise<ConvertResult> {
    const carried = await this.carryOver.carryOver(plan, tx);
    if (carried) {
      await this.markConverted(tx, plan, carried.accountId);
      return { ...carried, carriedOver: true };
    }
    // A revoked demo ends at conversion and frees the lead link for the client account (D-205).
    const endedDemoUserId = await this.demos.endForConvert(plan.leadId, plan.actorId, tx);
    const { userId, inviteToken } = await this.invites.mint(inviteeOf(plan), tx);
    const accountId = await this.accounts.createAccount(toAccountData(plan, userId), tx);
    await this.accounts.createContact(toContactData(plan, accountId, userId), tx);
    await this.audit.record(
      {
        action: "create",
        entityType: "client_account",
        entityId: accountId,
        after: { leadId: plan.leadId, status: "prospect", primaryContactUserId: userId },
      },
      tx,
    );
    await this.markConverted(tx, plan, accountId);
    return { carriedOver: false, accountId, userId, inviteToken, endedDemoUserId };
  }

  /** The lead turns read-only, pointing at its client account, with its audit. */
  private async markConverted(
    tx: Prisma.TransactionClient,
    plan: ConvertPlan,
    accountId: string,
  ): Promise<void> {
    await this.leads.markConverted(plan.leadId, accountId, plan.actorId, tx);
    await this.audit.record(
      {
        action: "update",
        entityType: "lead",
        entityId: plan.leadId,
        before: { status: plan.previousStatus },
        after: { status: "converted", convertedAccountId: accountId },
      },
      tx,
    );
  }

  /**
   * Edit the account's details from the hub (TW-13): name, the couple (bride and groom with their
   * fathers), preferred locations and the internal notes. Once the bride and groom are both named the
   * account takes the couple's name (withCoupleNaming). One transaction with its audit, which holds
   * exactly the changed fields.
   */
  async update(
    accountId: string,
    request: AccountUpdateRequest,
    actorId: string,
  ): Promise<AccountDetailView> {
    const current = await this.accounts.findAccount(accountId);
    if (!current) throw errors.notFound("No such account");
    const patch = withCoupleNaming(current, accountPatchOf(request));
    await this.prisma.$transaction(async (tx) => {
      await this.accounts.updateAccount(accountId, patch, actorId, tx);
      await this.audit.record(
        {
          action: "update",
          entityType: "client_account",
          entityId: accountId,
          before: beforeImage(current, patch),
          after: patch,
        },
        tx,
      );
    });
    return this.get(accountId);
  }

  async get(accountId: string): Promise<AccountDetailView> {
    const detail = await this.accounts.findById(accountId);
    if (!detail) throw errors.notFound("No such account");
    return toAccountDetailView(detail);
  }

  async list(query: AccountListQuery): Promise<AccountPage> {
    const { rows, nextCursor } = await this.accounts.list(
      { status: query.status, q: query.q },
      query.limit,
      query.cursor,
    );
    return { items: rows.map(toAccountView), nextCursor };
  }
}
