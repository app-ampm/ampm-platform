import { Injectable } from "@nestjs/common";

import type { Prisma } from "../../../generated/prisma/client.js";
import { AddressHolders } from "../../../identity/address-holders.service.js";
import { DemoUserService } from "../../../identity/demo-user.service.js";
import { SelfOpenedDemos } from "../../../identity/self-opened-demos.service.js";
import { AuditService } from "../../../policy/audit.service.js";
import { LeadActivitiesRepository } from "../leads/lead-activities.repository.js";
import type { ConvertPlan } from "./convert-plan.js";
import { DemoAccountsRepository, type DemoToClientData } from "./demo-accounts.repository.js";

/** The client account and login a carried-over demo became. */
export interface CarriedOverDemo {
  readonly accountId: string;
  readonly userId: string;
  /** They sign in once more, with what Sales confirmed (see `signInOf`). */
  readonly endsSessions: boolean;
}

/** What the new client signs in with. */
interface ClientSignIn {
  readonly phone: string | null;
  readonly endsSessions: boolean;
}

/**
 * Demo to client (Flow 1, W1 slice 1d, D-208). When a lead with a live demo converts, the prospect does
 * not start again: the demo login becomes the client login (same mobile, same sign-in, no invitation)
 * and the demo account becomes the client account, so the hotels they saved stay theirs. Their demo
 * requests are already on the lead's timeline (P-7), which the account keeps through its lead link. A
 * demo they opened themselves (D-442) becomes theirs on the mobile and email Sales confirmed with them. A
 * revoked demo is not carried over: Sales ended it, so Convert releases it and invites afresh. Runs in
 * Convert's transaction and audits what it changes there.
 */
@Injectable()
export class DemoCarryOverService {
  constructor(
    private readonly demoAccounts: DemoAccountsRepository,
    private readonly demoUsers: DemoUserService,
    private readonly selfOpened: SelfOpenedDemos,
    private readonly holders: AddressHolders,
    private readonly activities: LeadActivitiesRepository,
    private readonly audit: AuditService,
  ) {}

  /** Carry the lead's live demo over to its client account; null when the lead has no live demo. */
  async carryOver(
    plan: ConvertPlan,
    tx: Prisma.TransactionClient,
  ): Promise<CarriedOverDemo | null> {
    const demo = await this.demoAccounts.findForLead(plan.leadId, tx);
    if (!demo || demo.status === "closed") return null;
    const { name, email } = plan.contact;
    const { actorId } = plan;
    const { phone, endsSessions } = await this.signInOf(demo.demoUserId, plan, tx);
    await this.demoUsers.becomeClient(demo.demoUserId, { name, email, phone, actorId }, tx);
    await this.demoAccounts.becomeClient(demo.id, toClientData(plan, phone), tx);
    await this.recordAudit(tx, demo.id, demo.demoUserId);
    await this.activities.create(
      {
        leadId: plan.leadId,
        activityType: "demo",
        occurredAt: new Date(),
        userId: actorId,
        summary: "Demo carried over to the client account",
        questionnaireJson: undefined,
        nextFollowUpAt: null,
      },
      actorId,
      tx,
    );
    return { accountId: demo.id, userId: demo.demoUserId, endsSessions };
  }

  /**
   * The mobile Sales gave the demo, else the one Convert confirms: in a demo somebody opened themselves always that one,
   * since one of their two addresses was never proved. Whoever is in such a demo stays in only when what they proved is
   * what the client signs in with. A mobile another client has is left out, as it would lock both out (D-147).
   */
  private async signInOf(
    userId: string,
    { contact }: ConvertPlan,
    tx: Prisma.TransactionClient,
  ): Promise<ClientSignIn> {
    const own = await this.selfOpened.addressesOf(userId, tx);
    const given = own ? null : ((await this.demoUsers.find(userId))?.phone ?? null);
    const wanted = given ?? contact.phone;
    const phone = wanted && (await this.isAnotherClients(wanted, userId, tx)) ? null : wanted;
    if (!own) return { phone, endsSessions: false };
    const isProved = !(own.phone && own.email);
    const isTheirs = own.phone ? own.phone === phone : own.email === contact.email;
    return { phone, endsSessions: !(isProved && isTheirs) };
  }

  private async isAnotherClients(
    phone: string,
    userId: string,
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    await this.holders.lock([phone], tx);
    const holders = await this.holders.byPhone(phone, tx);
    return holders.some(({ id, userType }) => userType === "client" && id !== userId);
  }

  private async recordAudit(
    tx: Prisma.TransactionClient,
    accountId: string,
    userId: string,
  ): Promise<void> {
    await this.audit.record(
      {
        action: "update",
        entityType: "client_account",
        entityId: accountId,
        before: { isDemo: true },
        after: { isDemo: false, status: "prospect", primaryContactUserId: userId },
      },
      tx,
    );
    await this.audit.record(
      {
        action: "update",
        entityType: "user",
        entityId: userId,
        before: { userType: "demo" },
        after: { userType: "client" },
      },
      tx,
    );
  }
}

function toClientData(plan: ConvertPlan, signInPhone: string | null): DemoToClientData {
  const { name, relation, email, isDecisionMaker } = plan.contact;
  return {
    account: {
      name: plan.accountName,
      coupleNames: plan.coupleNames,
      brideName: plan.brideName,
      brideFatherName: plan.brideFatherName,
      groomName: plan.groomName,
      groomFatherName: plan.groomFatherName,
      preferredLocations: plan.preferredLocations,
    },
    contact: { name, relation, email, phone: signInPhone ?? plan.contact.phone, isDecisionMaker },
    actorId: plan.actorId,
  };
}
