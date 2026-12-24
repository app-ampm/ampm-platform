import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import {
  Prisma,
  type PaymentCounterpartyType,
  type PaymentDirection,
  type PaymentMethod,
  type PaymentPurpose,
  type PaymentStatus,
} from "../../../generated/prisma/client.js";

/** A payment as Finance reads it. The client receipt view selects a narrower set (payments.view.ts). */
export interface PaymentRow {
  readonly id: string;
  readonly accountId: string;
  /** Named here because Finance may not read client accounts (D-127). */
  readonly accountName: string;
  readonly direction: PaymentDirection;
  readonly purpose: PaymentPurpose;
  readonly amount: Prisma.Decimal;
  readonly currency: string;
  readonly method: PaymentMethod;
  readonly status: PaymentStatus;
  readonly provider: string | null;
  readonly providerRef: string | null;
  /** The bank's reference on a payment recorded by hand (D-262). */
  readonly reference: string | null;
  readonly relatedType: string | null;
  readonly relatedId: string | null;
  readonly paidAt: Date | null;
  readonly recordedBy: string | null;
  readonly createdAt: Date;
}

export interface PaymentWriteData {
  readonly accountId: string;
  readonly direction: PaymentDirection;
  readonly counterpartyType: PaymentCounterpartyType;
  readonly purpose: PaymentPurpose;
  readonly relatedType: string;
  readonly relatedId: string;
  readonly amount: Prisma.Decimal;
  readonly currency: string;
  readonly method: PaymentMethod;
  readonly provider: string | null;
  /** Null on a transfer only awaited: neither the gateway nor Finance has given it a reference. */
  readonly providerRef: string | null;
  readonly reference: string | null;
  readonly status: PaymentStatus;
  readonly paidAt: Date | null;
  readonly recordedBy: string | null;
  readonly clientVisible: boolean;
  readonly createdBy: string | null;
}

/** A subscription's gateway order as its payment row records it. */
export interface GatewayOrderRow {
  readonly orderId: string;
  readonly status: PaymentStatus;
  readonly amount: Prisma.Decimal;
  readonly currency: string;
  readonly createdAt: Date;
}

/** A payment towards a plan that nobody has finished: an unpaid online order, or an awaited transfer. */
export interface OpenAttemptRow {
  readonly id: string;
  readonly status: PaymentStatus;
  readonly method: PaymentMethod;
  readonly providerRef: string | null;
}

export interface PaymentListFilters {
  readonly accountId?: string | undefined;
  /** One subscription's payments (TW-14, D-216). */
  readonly subscriptionId?: string | undefined;
  readonly direction?: PaymentDirection | undefined;
}

const PAYMENT_FIELDS = {
  id: true,
  accountId: true,
  direction: true,
  purpose: true,
  amount: true,
  currency: true,
  method: true,
  status: true,
  provider: true,
  providerRef: true,
  reference: true,
  relatedType: true,
  relatedId: true,
  paidAt: true,
  recordedBy: true,
  createdAt: true,
  account: { select: { name: true } },
} as const;

type SelectedPayment = Prisma.PaymentGetPayload<{ select: typeof PAYMENT_FIELDS }>;

function toRow({ account, ...payment }: SelectedPayment): PaymentRow {
  return { ...payment, accountName: account.name };
}

@Injectable()
export class PaymentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: PaymentWriteData, client: Prisma.TransactionClient): Promise<string> {
    const payment = await client.payment.create({ data, select: { id: true } });
    return payment.id;
  }

  /** The payment behind a gateway reference (the webhook idempotency anchor); for the activation job. */
  async findByProviderRef(
    providerRef: string,
    client: Prisma.TransactionClient,
  ): Promise<{ id: string; status: PaymentStatus; relatedId: string | null } | null> {
    return client.payment.findFirst({
      where: { providerRef },
      select: { id: true, status: true, relatedId: true },
    });
  }

  async markSucceeded(id: string, paidAt: Date, client: Prisma.TransactionClient): Promise<void> {
    await client.payment.update({ where: { id }, data: { status: "succeeded", paidAt } });
  }

  /** The gateway order reference recorded for a subscription's purchase — the dev stub completion anchor. */
  async gatewayRefForSubscription(subscriptionId: string): Promise<string | null> {
    return (await this.latestGatewayOrder(subscriptionId))?.orderId ?? null;
  }

  /**
   * The newest gateway order recorded for a subscription's purchase, with what deciding to hand it back
   * again needs: its payment's status, the amount and currency it was made for, and when (D-149).
   */
  async latestGatewayOrder(subscriptionId: string): Promise<GatewayOrderRow | null> {
    const payment = await this.prisma.payment.findFirst({
      where: {
        relatedType: "subscription",
        relatedId: subscriptionId,
        method: "gateway",
        deletedAt: null,
      },
      orderBy: { createdAt: "desc" },
      select: { providerRef: true, status: true, amount: true, currency: true, createdAt: true },
    });
    if (!payment?.providerRef) return null;
    const { providerRef, ...rest } = payment;
    return { orderId: providerRef, ...rest };
  }

  async markFailed(id: string, client: Prisma.TransactionClient): Promise<void> {
    await client.payment.update({ where: { id }, data: { status: "failed" } });
  }

  /** The payments towards a subscription that are still open (D-305). */
  async openAttempts(
    subscriptionId: string,
    client: Prisma.TransactionClient,
  ): Promise<OpenAttemptRow[]> {
    return client.payment.findMany({
      where: {
        relatedType: "subscription",
        relatedId: subscriptionId,
        status: { in: ["initiated", "pending"] },
        deletedAt: null,
      },
      select: { id: true, status: true, method: true, providerRef: true },
    });
  }

  /** Cancels an open attempt, unless its status changed since it was read; whether it did. */
  async markCancelled(
    { id, status }: Pick<OpenAttemptRow, "id" | "status">,
    client: Prisma.TransactionClient,
  ): Promise<boolean> {
    const { count } = await client.payment.updateMany({
      where: { id, status },
      data: { status: "cancelled" },
    });
    return count === 1;
  }

  /** The ledger, newest first. A cancelled payment is no money and nothing to wait for: left out (D-305). */
  async list(
    filters: PaymentListFilters,
    limit: number,
    cursor?: string,
  ): Promise<{ rows: PaymentRow[]; nextCursor: string | null }> {
    const where: Prisma.PaymentWhereInput = { deletedAt: null, status: { not: "cancelled" } };
    // The whole ledger leaves demo accounts out, as the subscription report does (D-127); one account
    // asked for by id lists its own payments, demo or not.
    if (filters.accountId) where.accountId = filters.accountId;
    else where.account = { isDemo: false };
    if (filters.direction) where.direction = filters.direction;
    if (filters.subscriptionId) {
      where.relatedType = "subscription";
      where.relatedId = filters.subscriptionId;
    }
    const payments = await this.prisma.payment.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: PAYMENT_FIELDS,
    });
    const hasMore = payments.length > limit;
    const rows = (hasMore ? payments.slice(0, limit) : payments).map(toRow);
    return { rows, nextCursor: hasMore ? rows[rows.length - 1]!.id : null };
  }
}
