import { Injectable } from "@nestjs/common";

import { NEWEST_FIRST, OLDEST_FIRST, readPage } from "../../../db/list-page.js";
import { PrismaService } from "../../../db/prisma.service.js";
import {
  Prisma,
  type PaymentMethod,
  type PaymentStatus,
  type SubscriptionStatus,
} from "../../../generated/prisma/client.js";

/** The latest client-visible inbound payment towards a subscription. */
export interface SubscriptionReportPaymentRow {
  readonly method: PaymentMethod;
  readonly status: PaymentStatus;
  readonly paidAt: Date | null;
  readonly createdAt: Date;
}

/** One subscription in the report: CLIENT-class fields of the subscription, its account and plan. */
export interface SubscriptionReportDbRow {
  readonly id: string;
  readonly accountId: string;
  readonly accountName: string;
  readonly planId: string;
  readonly planName: string;
  readonly priceAmount: Prisma.Decimal;
  readonly status: SubscriptionStatus;
  readonly startsAt: Date | null;
  readonly endsAt: Date | null;
  readonly createdAt: Date;
  readonly lastPayment: SubscriptionReportPaymentRow | null;
}

const REPORT_FIELDS = {
  id: true,
  accountId: true,
  planId: true,
  status: true,
  startsAt: true,
  endsAt: true,
  createdAt: true,
  account: { select: { name: true } },
  plan: { select: { name: true, priceAmount: true } },
} as const;

type SelectedSubscription = Prisma.SubscriptionGetPayload<{ select: typeof REPORT_FIELDS }>;

/**
 * The reads behind the subscription status report (§5.16, D-127). Scoping lives here: deleted
 * subscriptions and accounts are left out, and so are demo accounts, whose subscriptions are not money
 * anyone collects. Only client-visible inbound payments count as a subscription's payment history.
 */
@Injectable()
export class SubscriptionReportRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** How many subscriptions the report would list at this status (the staff dashboard, D-233). */
  count(status: SubscriptionStatus): Promise<number> {
    return this.prisma.subscription.count({ where: reportWhere(status) });
  }

  async list(
    status: SubscriptionStatus | undefined,
    limit: number,
    cursor?: string,
  ): Promise<{ rows: SubscriptionReportDbRow[]; nextCursor: string | null }> {
    const { rows, nextCursor } = await readPage(
      reportOrder(status),
      { limit, cursor },
      ({ after, ...page }) =>
        this.prisma.subscription.findMany({
          where: { AND: [reportWhere(status), after] },
          ...page,
          select: REPORT_FIELDS,
        }),
    );
    return { rows: await this.withLastPayments(rows), nextCursor };
  }

  /** The whole filtered report for an export, up to `max` rows; `truncated` when more were left out. */
  async export(
    status: SubscriptionStatus | undefined,
    max: number,
  ): Promise<{ rows: SubscriptionReportDbRow[]; truncated: boolean }> {
    const subs = await this.prisma.subscription.findMany({
      where: reportWhere(status),
      orderBy: [...reportOrder(status).orderBy],
      take: max + 1,
      select: REPORT_FIELDS,
    });
    const truncated = subs.length > max;
    return { rows: await this.withLastPayments(subs.slice(0, max)), truncated };
  }

  private async withLastPayments(
    subs: readonly SelectedSubscription[],
  ): Promise<SubscriptionReportDbRow[]> {
    const payments = await this.lastPayments(subs.map((sub) => sub.id));
    return subs.map((sub) => toRow(sub, payments.get(sub.id) ?? null));
  }

  /**
   * The newest client-visible inbound payment per subscription, in one query for the whole page. An
   * attempt that was closed for another one is not the last one (D-305).
   */
  private async lastPayments(
    subscriptionIds: readonly string[],
  ): Promise<Map<string, SubscriptionReportPaymentRow>> {
    const latest = new Map<string, SubscriptionReportPaymentRow>();
    if (subscriptionIds.length === 0) return latest;
    const payments = await this.prisma.payment.findMany({
      where: {
        relatedType: "subscription",
        relatedId: { in: [...subscriptionIds] },
        direction: "inbound",
        clientVisible: true,
        status: { not: "cancelled" },
        deletedAt: null,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { relatedId: true, method: true, status: true, paidAt: true, createdAt: true },
    });
    for (const { relatedId, ...payment } of payments) {
      if (relatedId && !latest.has(relatedId)) latest.set(relatedId, payment);
    }
    return latest;
  }
}

/**
 * The report's scoping and order, shared by the page and the export: deleted subscriptions and
 * accounts and demo accounts left out; Finance's awaiting queue oldest first, everything else newest
 * first.
 */
const reportWhere = (status: SubscriptionStatus | undefined): Prisma.SubscriptionWhereInput => ({
  deletedAt: null,
  ...(status ? { status } : {}),
  account: { isDemo: false, deletedAt: null },
});

const reportOrder = (status: SubscriptionStatus | undefined) =>
  status === "pending_payment" ? OLDEST_FIRST : NEWEST_FIRST;

function toRow(
  sub: SelectedSubscription,
  lastPayment: SubscriptionReportPaymentRow | null,
): SubscriptionReportDbRow {
  return {
    id: sub.id,
    accountId: sub.accountId,
    accountName: sub.account.name,
    planId: sub.planId,
    planName: sub.plan.name,
    priceAmount: sub.plan.priceAmount,
    status: sub.status,
    startsAt: sub.startsAt,
    endsAt: sub.endsAt,
    createdAt: sub.createdAt,
    lastPayment,
  };
}
