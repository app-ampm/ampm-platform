import { Injectable } from "@nestjs/common";
import { indiaMoment } from "@ampm/core";

import type { DaySpan } from "../../../calendar/calendar-ask.js";
import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";

const BOOKED = {
  id: true,
  direction: true,
  purpose: true,
  amount: true,
  method: true,
  providerRef: true,
  reference: true,
  relatedType: true,
  relatedId: true,
  paidAt: true,
  account: { select: { name: true } },
  project: { select: { code: true, name: true } },
} as const satisfies Prisma.PaymentSelect;

type BookedRow = Prisma.PaymentGetPayload<{ select: typeof BOOKED }>;

/** One payment as the books have it. */
export interface BookedPayment extends Omit<BookedRow, "paidAt" | "providerRef"> {
  readonly paidAt: Date;
  /** The plan a client bought with it; null for every other. */
  readonly plan: string | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * All the money that moved, for AMPM's books (D-343): what clients paid for a plan and for their weddings, what they were
 * given back, and what AMPM paid hotels and vendors. RESTRICTED-FINANCE. A demo's is nobody's money and is left out; an
 * archived client's is in, as in the ledger, since it did move.
 */
@Injectable()
export class PaymentBook {
  constructor(private readonly prisma: PrismaService) {}

  /** By the day in India it moved, the first first. */
  async between({ from, to }: DaySpan, limit: number): Promise<BookedPayment[]> {
    const end = new Date(indiaMoment(to, "00:00").getTime() + DAY_MS);
    const rows = await this.prisma.payment.findMany({
      where: {
        status: "succeeded",
        paidAt: { gte: indiaMoment(from, "00:00"), lt: end },
        deletedAt: null,
        account: { isDemo: false },
      },
      orderBy: [{ paidAt: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      take: limit,
      select: BOOKED,
    });
    const plans = await this.plansOf(rows);
    return rows.flatMap(({ paidAt, providerRef, ...row }) => {
      if (paidAt === null) return [];
      // The gateway's own number is what its statement has; on one written down by hand that column is only a key.
      const reference = row.method === "gateway" ? providerRef : row.reference;
      return [{ ...row, paidAt, reference, plan: plans.get(row.relatedId ?? "") ?? null }];
    });
  }

  private async plansOf(rows: readonly BookedRow[]): Promise<ReadonlyMap<string, string>> {
    const ids = rows.flatMap(({ relatedType, relatedId }) =>
      relatedType === "subscription" && relatedId !== null ? [relatedId] : [],
    );
    const bought = await this.prisma.subscription.findMany({
      where: { id: { in: ids } },
      select: { id: true, plan: { select: { name: true } } },
    });
    return new Map(bought.map(({ id, plan }) => [id, plan.name]));
  }
}
