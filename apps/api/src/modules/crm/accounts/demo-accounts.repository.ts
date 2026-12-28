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
  /** The prospect opened it on the website, and nobody at AMPM has closed or reopened it since (D-442). */
  readonly isSelfOpened: boolean;
  readonly updatedAt: Date;
}

/** Where a demo's sign-in codes go. */
export interface DemoAddresses {
  readonly phone: string | null;
  readonly email: string | null;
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
    readonly phone: string | null;
    readonly isDecisionMaker: boolean;
  };
  readonly actorId: string;
}

/** What a new demo account is made from. */
export interface DemoAccountWriteData extends DemoAddresses {
  readonly leadId: string;
  readonly name: string;
  readonly demoUserId: string;
  readonly actorId: string;
}

/**
 * The demo accounts of leads, opened by the prospect or by Sales (D-205, D-442). The unique
 * `client_accounts.lead_id` keeps it to one per lead, so a re-grant reopens the same account; a closed one is a revoked demo. Every write runs in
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
      select: {
        id: true,
        status: true,
        primaryContactUserId: true,
        createdBy: true,
        updatedBy: true,
        updatedAt: true,
      },
    });
    if (!account?.primaryContactUserId) return null;
    return {
      id: account.id,
      status: account.status,
      demoUserId: account.primaryContactUserId,
      isSelfOpened: [account.createdBy, account.updatedBy ?? account.createdBy].every(
        (by) => by === account.primaryContactUserId,
      ),
      updatedAt: account.updatedAt,
    };
  }

  /** The open demo account a demo login belongs to, with its lead; null when closed or released. */
  async findOpenForDemoUser(
    demoUserId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{ id: string; leadId: string } | null> {
    const account = await client.clientAccount.findFirst({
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

  /**
   * The login of a demo AMPM ended, on a lead still being worked, that every one of these addresses belonged to; null when
   * there is none (D-442). A lead that came to nothing ends nobody's chance of another demo.
   */
  async findEndedFor(
    { phone, email }: DemoAddresses,
    client: Prisma.TransactionClient,
  ): Promise<string | null> {
    if (!phone && !email) return null;
    const contact = await client.accountContact.findFirst({
      where: {
        relation: "self",
        deletedAt: null,
        ...(phone ? { phone } : {}),
        ...(email ? { email } : {}),
        account: {
          isDemo: true,
          status: "closed",
          deletedAt: null,
          lead: { deletedAt: null, status: { notIn: ["closed", "converted"] } },
        },
      },
      select: { userId: true },
    });
    return contact?.userId ?? null;
  }

  /** The email a demo's codes go to; its mobile is on the login. */
  async emailOf(id: string): Promise<string | null> {
    const contact = await this.prisma.accountContact.findFirst({
      where: { accountId: id, relation: "self", deletedAt: null },
      select: { email: true },
    });
    return contact?.email ?? null;
  }

  /** Give a demo whose own lead came to nothing to the new lead of the same person (D-442). */
  async moveToLead(
    id: string,
    leadId: string,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.clientAccount.update({ where: { id }, data: { leadId, updatedBy: actorId } });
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
        email: data.email,
        isDecisionMaker: true,
        userId: data.demoUserId,
        createdBy: data.actorId,
      },
    });
    return account.id;
  }

  /** Reopen a revoked demo account on the (possibly new) mobile and email it is signed in to with. */
  async reopen(
    id: string,
    { phone, email }: DemoAddresses,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.clientAccount.update({
      where: { id },
      data: { status: "prospect", updatedBy: actorId },
    });
    await tx.accountContact.updateMany({
      where: { accountId: id, relation: "self", deletedAt: null },
      data: { phone, email, updatedBy: actorId },
    });
  }

  /**
   * Make the demo account its lead's client account (D-208): the same row, so everything kept against
   * it (saved hotels, the lead link) carries over. Its `self` contact takes the converted contact's
   * details.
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
