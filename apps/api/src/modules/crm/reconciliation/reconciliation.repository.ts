import { Injectable } from "@nestjs/common";
import type { ReconciliationItemKind, ReconciliationItemsQuery } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";
import type { GatewaySettlementRow } from "../subscriptions/settlement-report.js";

/** A gateway payment as reconciliation compares it: its order id, amount and status. */
export interface ComparablePayment {
  readonly id: string;
  readonly providerRef: string | null;
  readonly amount: Prisma.Decimal;
  readonly currency: string;
  readonly status: string;
}

/** A new finding: the kind and what it names. */
export interface Finding {
  readonly kind: ReconciliationItemKind;
  readonly settlementLineId: string | null;
  readonly paymentId: string | null;
}

const PAYMENT_SELECT = {
  id: true,
  accountId: true,
  amount: true,
  currency: true,
  status: true,
  providerRef: true,
  relatedType: true,
  relatedId: true,
  paidAt: true,
  account: { select: { name: true } },
} as const satisfies Prisma.PaymentSelect;

const LINE_SELECT = {
  id: true,
  entityId: true,
  lineType: true,
  orderId: true,
  settlementId: true,
  amount: true,
  fee: true,
  tax: true,
  currency: true,
  settledAt: true,
  reportDate: true,
} as const satisfies Prisma.GatewaySettlementLineSelect;

const ITEM_SELECT = {
  id: true,
  kind: true,
  status: true,
  detectedAt: true,
  resolutionNote: true,
  resolvedAt: true,
  resolvedBy: true,
  settlementLine: { select: LINE_SELECT },
  payment: { select: PAYMENT_SELECT },
} as const satisfies Prisma.ReconciliationItemSelect;

export type ReconciliationItemRow = Prisma.ReconciliationItemGetPayload<{
  select: typeof ITEM_SELECT;
}>;

const MINOR = 100;

function decimalOf(minor: number | null): Prisma.Decimal | null {
  return minor === null ? null : new Prisma.Decimal(minor).div(MINOR);
}

/**
 * Prisma access for TW-80 reconciliation (D-239): the gateway's settlement lines, the gateway payments
 * they are compared with, and the items Finance works. Module B's own tables only.
 */
@Injectable()
export class ReconciliationRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The live gateway payments for these order ids, keyed by order id. */
  async paymentsByOrder(orderIds: readonly string[]): Promise<Map<string, ComparablePayment>> {
    if (orderIds.length === 0) return new Map();
    const rows = await this.prisma.payment.findMany({
      where: { providerRef: { in: [...orderIds] }, method: "gateway", deletedAt: null },
      select: { id: true, providerRef: true, amount: true, currency: true, status: true },
    });
    return new Map(rows.map((row) => [row.providerRef ?? "", row]));
  }

  /**
   * Store a day's lines, each with the payment it matched; a line already stored is left as it was.
   * Returns the lines this call added, so only those are judged.
   */
  async storeLines(
    provider: string,
    reportDate: Date,
    rows: readonly GatewaySettlementRow[],
    matched: ReadonlyMap<string, ComparablePayment>,
    tx: Prisma.TransactionClient,
  ): Promise<{ id: string; entityId: string }[]> {
    if (rows.length === 0) return [];
    const known = await tx.gatewaySettlementLine.findMany({
      where: { provider, entityId: { in: rows.map((row) => row.entityId) } },
      select: { entityId: true },
    });
    const seen = new Set(known.map((row) => row.entityId));
    const fresh = rows.filter((row) => !seen.has(row.entityId));
    if (fresh.length === 0) return [];
    await tx.gatewaySettlementLine.createMany({
      data: fresh.map((row) => ({
        provider,
        entityId: row.entityId,
        lineType: row.lineType,
        orderId: row.orderId,
        settlementId: row.settlementId,
        amount: decimalOf(row.amountMinor) ?? new Prisma.Decimal(0),
        fee: decimalOf(row.feeMinor),
        tax: decimalOf(row.taxMinor),
        currency: row.currency,
        settledAt: row.settledAt,
        reportDate,
        paymentId: row.orderId ? (matched.get(row.orderId)?.id ?? null) : null,
      })),
      skipDuplicates: true,
    });
    return tx.gatewaySettlementLine.findMany({
      where: { provider, entityId: { in: fresh.map((row) => row.entityId) } },
      select: { id: true, entityId: true },
    });
  }

  /** File findings; one already filed for the same line or payment is skipped. Returns how many were new. */
  async fileFindings(findings: readonly Finding[], tx: Prisma.TransactionClient): Promise<number> {
    if (findings.length === 0) return 0;
    const result = await tx.reconciliationItem.createMany({
      data: [...findings],
      skipDuplicates: true,
    });
    return result.count;
  }

  /** Close the open "not settled" items of payments a settlement has now answered. */
  async clearNotSettled(
    paymentIds: readonly string[],
    note: string,
    now: Date,
    tx: Prisma.TransactionClient,
  ) {
    if (paymentIds.length === 0) return 0;
    const result = await tx.reconciliationItem.updateMany({
      where: { kind: "not_settled", status: "open", paymentId: { in: [...paymentIds] } },
      data: { status: "cleared", resolutionNote: note, resolvedAt: now },
    });
    return result.count;
  }

  /**
   * Gateway payments captured between `from` and `before` that no settlement line has matched: the
   * candidates for "not settled". The lower bound keeps a first run from flagging old history.
   */
  async unsettledPayments(from: Date, before: Date): Promise<string[]> {
    const rows = await this.prisma.payment.findMany({
      where: {
        method: "gateway",
        status: "succeeded",
        deletedAt: null,
        paidAt: { gte: from, lt: before },
        settlementLines: { none: { deletedAt: null } },
      },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  async listItems(
    query: ReconciliationItemsQuery,
  ): Promise<{ rows: ReconciliationItemRow[]; nextCursor: string | null }> {
    const rows = await this.prisma.reconciliationItem.findMany({
      where: { status: query.status, deletedAt: null, ...(query.kind ? { kind: query.kind } : {}) },
      orderBy: [{ detectedAt: "asc" }, { id: "asc" }],
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      select: ITEM_SELECT,
    });
    const hasMore = rows.length > query.limit;
    const page = hasMore ? rows.slice(0, query.limit) : rows;
    return { rows: page, nextCursor: hasMore ? (page.at(-1)?.id ?? null) : null };
  }

  findItem(id: string): Promise<ReconciliationItemRow | null> {
    return this.prisma.reconciliationItem.findFirst({
      where: { id, deletedAt: null },
      select: ITEM_SELECT,
    });
  }

  /** Resolve an item still open; false when someone resolved it first. */
  async resolve(
    id: string,
    note: string,
    actorId: string,
    now: Date,
    tx: Prisma.TransactionClient,
  ) {
    const result = await tx.reconciliationItem.updateMany({
      where: { id, status: "open", deletedAt: null },
      data: {
        status: "resolved",
        resolutionNote: note,
        resolvedAt: now,
        resolvedBy: actorId,
        updatedBy: actorId,
      },
    });
    return result.count === 1;
  }

  async openCounts(): Promise<Record<ReconciliationItemKind, number>> {
    const rows = await this.prisma.reconciliationItem.groupBy({
      by: ["kind"],
      where: { status: "open", deletedAt: null },
      _count: { _all: true },
    });
    const counts: Record<ReconciliationItemKind, number> = {
      not_in_ampm: 0,
      differs: 0,
      not_settled: 0,
    };
    for (const row of rows) counts[row.kind] = row._count._all;
    return counts;
  }

  async lineCounts(since: Date): Promise<{ lines: number; matched: number; latest: Date | null }> {
    const where = { deletedAt: null, reportDate: { gte: since } };
    const [lines, matched, latest] = await Promise.all([
      this.prisma.gatewaySettlementLine.count({ where }),
      this.prisma.gatewaySettlementLine.count({ where: { ...where, paymentId: { not: null } } }),
      this.prisma.gatewaySettlementLine.aggregate({
        _max: { reportDate: true },
        where: { deletedAt: null },
      }),
    ]);
    return { lines, matched, latest: latest._max.reportDate };
  }

  /** Staff names for the people who resolved items. */
  async namesOf(ids: readonly string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const rows = await this.prisma.user.findMany({
      where: { id: { in: [...ids] } },
      select: { id: true, name: true },
    });
    return new Map(rows.map((row) => [row.id, row.name]));
  }

  transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(work);
  }
}
