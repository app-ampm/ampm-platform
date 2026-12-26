import { Injectable } from "@nestjs/common";
import type { ClientAccountStatus } from "@ampm/core";

import { ERASED } from "../../../common/guest-record.js";
import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";

/** A lead's demo account: the `is_demo` client account whose primary contact is the demo login. */
export interface DemoAccountRow {
  readonly id: string;
  readonly status: ClientAccountStatus;
  readonly demoUserId: string;
  readonly updatedAt: Date;
}

/** The account and `self` contact details a carried-over demo account takes at Convert (D-208). */
export interface DemoToClientData {
  readonly account: {
    readonly name: string;
    readonly coupleNames: string | null;
    readonly brideName: string | null;
    readonly brideFatherName: string | null;
    readonly groomName: string | null;
    readonly groomFatherName: string | null;
    readonly preferredLocations: string | null;
  };
  readonly contact: {
    readonly name: string;
    readonly relation: string;
    readonly email: string;
    readonly isDecisionMaker: boolean;
  };
  readonly actorId: string;
}

/** What a new demo account is made from. */
export interface DemoAccountWriteData {
  readonly leadId: string;
  readonly name: string;
  readonly demoUserId: string;
  readonly phone: string;
  readonly actorId: string;
}

/**
 * The demo accounts Sales grants on leads (D-205). The unique `client_accounts.lead_id` keeps it to one
 * per lead, so a re-grant reopens the same account; a closed one is a revoked demo. Every write runs in
 * the caller's transaction, beside the demo login the kernel opens.
 */
@Injectable()
export class DemoAccountsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The lead's demo account, open or closed, or null when it never had one. */
  async findForLead(
    leadId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<DemoAccountRow | null> {
    const account = await client.clientAccount.findFirst({
      where: { leadId, isDemo: true, deletedAt: null },
      select: { id: true, status: true, primaryContactUserId: true, updatedAt: true },
    });
    if (!account?.primaryContactUserId) return null;
    return {
      id: account.id,
      status: account.status,
      demoUserId: account.primaryContactUserId,
      updatedAt: account.updatedAt,
    };
  }

  /** The open demo account a demo login belongs to, with its lead; null when closed or released. */
  async findOpenForDemoUser(demoUserId: string): Promise<{ id: string; leadId: string } | null> {
    const account = await this.prisma.clientAccount.findFirst({
      where: {
        primaryContactUserId: demoUserId,
        isDemo: true,
        deletedAt: null,
        status: { not: "closed" },
        leadId: { not: null },
      },
      select: { id: true, leadId: true },
    });
    return account?.leadId ? { id: account.id, leadId: account.leadId } : null;
  }

  /** Create the demo account and its `self` contact (the contact links the login to the account). */
  async create(data: DemoAccountWriteData, tx: Prisma.TransactionClient): Promise<string> {
    const account = await tx.clientAccount.create({
      data: {
        name: data.name,
        isDemo: true,
        status: "prospect",
        primaryContactUserId: data.demoUserId,
        leadId: data.leadId,
        createdBy: data.actorId,
      },
      select: { id: true },
    });
    await tx.accountContact.create({
      data: {
        accountId: account.id,
        name: data.name,
        relation: "self",
        phone: data.phone,
        isDecisionMaker: true,
        userId: data.demoUserId,
        createdBy: data.actorId,
      },
    });
    return account.id;
  }

  /** Reopen a revoked demo account on the (possibly new) mobile its login now has. */
  async reopen(
    id: string,
    phone: string,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.clientAccount.update({
      where: { id },
      data: { status: "prospect", updatedBy: actorId },
    });
    await tx.accountContact.updateMany({
      where: { accountId: id, relation: "self", deletedAt: null },
      data: { phone, updatedBy: actorId },
    });
  }

  /**
   * Make the demo account its lead's client account (D-208): the same row, so everything kept against
   * it (saved hotels, the lead link) carries over. Its `self` contact takes the converted contact's
   * details; the mobile stays the one the person signs in with.
   */
  async becomeClient(
    id: string,
    data: DemoToClientData,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.clientAccount.update({
      where: { id },
      data: { ...data.account, isDemo: false, status: "prospect", updatedBy: data.actorId },
    });
    await tx.accountContact.updateMany({
      where: { accountId: id, relation: "self", deletedAt: null },
      data: { ...data.contact, updatedBy: data.actorId },
    });
  }

  /** Close a demo account: a revoked demo. */
  async close(id: string, actorId: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.clientAccount.update({
      where: { id },
      data: { status: "closed", updatedBy: actorId },
    });
  }

  /** Close the demo account of a lead that is erased (D-395), and forget who had it. */
  async erase(id: string, actorId: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.clientAccount.update({
      where: { id },
      data: { name: ERASED, status: "closed", updatedBy: actorId },
    });
    await tx.accountContact.updateMany({
      where: { accountId: id },
      data: { name: ERASED, phone: null, email: null, updatedBy: actorId },
    });
  }

  /** Close the demo account and release its lead, so Convert can give the lead its client account. */
  async closeAndRelease(id: string, actorId: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.clientAccount.update({
      where: { id },
      data: { status: "closed", leadId: null, updatedBy: actorId },
    });
  }
}
