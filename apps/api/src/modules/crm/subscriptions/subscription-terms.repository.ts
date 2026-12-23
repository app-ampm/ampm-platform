import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import type {
  PaymentMethod,
  PaymentPurpose,
  PaymentStatus,
  Prisma,
  SubscriptionStatus,
} from "../../../generated/prisma/client.js";

/** A term the client sees (CP-01, CP-11): a subscription past its order, with its plan's name. */
export interface TermRow {
  readonly id: string;
  readonly status: SubscriptionStatus;
  readonly startsAt: Date | null;
  readonly endsAt: Date | null;
  readonly plan: { readonly name: string };
}

/** A receipt the client sees (CP-11): only the fields `paymentClientView` carries. */
export interface ReceiptRow {
  readonly id: string;
  readonly amount: Prisma.Decimal;
  readonly purpose: PaymentPurpose;
  readonly method: PaymentMethod;
  readonly status: PaymentStatus;
  readonly paidAt: Date | null;
  readonly createdAt: Date;
}

/** The statuses whose term still runs: a renewal waits for the latest of them to end (D-217). */
const RUNNING: SubscriptionStatus[] = ["active", "expiring"];
const MAX_TERMS = 20;
const MAX_RECEIPTS = 50;

/**
 * The account's terms as a whole (D-217): what the client sees of their plan and payments, where a
 * renewal starts, and whether an ending term has a successor. Scoped to one account, soft deletes out.
 */
@Injectable()
export class SubscriptionTermsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Every term on the account (never an unpaid order), latest start first. */
  async termsOf(accountId: string): Promise<TermRow[]> {
    return this.prisma.subscription.findMany({
      where: { accountId, deletedAt: null, status: { not: "pending_payment" } },
      orderBy: [{ startsAt: { sort: "desc", nulls: "last" } }, { id: "desc" }],
      take: MAX_TERMS,
      select: {
        id: true,
        status: true,
        startsAt: true,
        endsAt: true,
        plan: { select: { name: true } },
      },
    });
  }

  /**
   * The client's receipts for their plan: inbound, client-visible, paid or refunded; newest first. What they
   * pay for their wedding is read with the wedding (D-325).
   */
  async receiptsOf(accountId: string): Promise<ReceiptRow[]> {
    return this.prisma.payment.findMany({
      where: {
        accountId,
        deletedAt: null,
        direction: "inbound",
        clientVisible: true,
        purpose: { not: "milestone" },
        status: { in: ["succeeded", "refunded"] },
      },
      orderBy: [{ paidAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }, { id: "desc" }],
      take: MAX_RECEIPTS,
      select: {
        id: true,
        amount: true,
        purpose: true,
        method: true,
        status: true,
        paidAt: true,
        createdAt: true,
      },
    });
  }

  /** The latest end of the account's other running terms: where a renewal starts (D-217). */
  async runningEnd(
    accountId: string,
    exceptId: string,
    client: Prisma.TransactionClient,
  ): Promise<Date | null> {
    const latest = await client.subscription.aggregate({
      where: { accountId, deletedAt: null, id: { not: exceptId }, status: { in: RUNNING } },
      _max: { endsAt: true },
    });
    return latest._max.endsAt;
  }

  /** Whether another running term outlasts `now`: the client has renewed, so an ending term is quiet. */
  async hasLaterTerm(accountId: string, exceptId: string, now: Date): Promise<boolean> {
    const later = await this.prisma.subscription.count({
      where: {
        accountId,
        deletedAt: null,
        id: { not: exceptId },
        status: { in: RUNNING },
        OR: [{ endsAt: null }, { endsAt: { gt: now } }],
      },
    });
    return later > 0;
  }
}
