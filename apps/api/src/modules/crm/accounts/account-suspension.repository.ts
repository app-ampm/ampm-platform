import { Injectable } from "@nestjs/common";

import { findAccountClientUserIds, findAccountSalesUserIds } from "../../../db/account-lookup.js";
import { PrismaService } from "../../../db/prisma.service.js";
import type { ClientAccountStatus, Prisma } from "../../../generated/prisma/client.js";

/** What a suspension or its lifting needs to know of an account (D-215). */
export interface SuspendableAccount {
  readonly id: string;
  readonly status: ClientAccountStatus;
  readonly isDemo: boolean;
  readonly statusBeforeSuspension: ClientAccountStatus | null;
}

/** A client login told of the suspension or its end, by email (Flow 12). */
export interface AccountLogin {
  readonly id: string;
  readonly name: string;
}

/**
 * The client account's suspension (W3 slice 3b, D-215): read the account, move its status by
 * compare-and-swap, and find who is affected and who is told. Business rules are the service's.
 */
@Injectable()
export class AccountSuspensionRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAccount(id: string): Promise<SuspendableAccount | null> {
    return this.prisma.clientAccount.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, status: true, isDemo: true, statusBeforeSuspension: true },
    });
  }

  /** Suspends the account if it still has the status read; the count is 0 when it changed meanwhile. */
  async suspend(
    account: SuspendableAccount,
    reason: string,
    actorId: string,
    client: Prisma.TransactionClient,
  ): Promise<number> {
    const { count } = await client.clientAccount.updateMany({
      where: { id: account.id, status: account.status, deletedAt: null },
      data: {
        status: "suspended",
        statusBeforeSuspension: account.status,
        suspendedAt: new Date(),
        suspendReason: reason,
        updatedBy: actorId,
      },
    });
    return count;
  }

  /** Lifts the suspension back to `to`, if the account is still suspended. */
  async reinstate(
    id: string,
    to: ClientAccountStatus,
    actorId: string,
    client: Prisma.TransactionClient,
  ): Promise<number> {
    const { count } = await client.clientAccount.updateMany({
      where: { id, status: "suspended", deletedAt: null },
      data: {
        status: to,
        statusBeforeSuspension: null,
        suspendedAt: null,
        suspendReason: null,
        updatedBy: actorId,
      },
    });
    return count;
  }

  /** Every client login on the account, whatever its state: each one's sessions end. */
  clientUserIds(accountId: string): Promise<string[]> {
    return findAccountClientUserIds(this.prisma, accountId);
  }

  /** The logins that can sign in today, who are told by email. */
  activeLogins(accountId: string): Promise<AccountLogin[]> {
    return this.prisma.user.findMany({
      where: {
        status: "active",
        userType: "client",
        deletedAt: null,
        accountContacts: { some: { accountId, deletedAt: null } },
      },
      select: { id: true, name: true },
      orderBy: { createdAt: "asc" },
    });
  }

  salesUserIds(accountId: string): Promise<string[]> {
    return findAccountSalesUserIds(this.prisma, accountId);
  }
}
