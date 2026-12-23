import { Injectable } from "@nestjs/common";

import type { DaySpan } from "../../../calendar/calendar-ask.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { storedDay } from "../../../db/stored-times.js";
import type { Prisma } from "../../../generated/prisma/client.js";

const BOOKED = {
  description: true,
  amount: true,
  incurredAt: true,
  invoiceId: true,
  invoice: { select: { invoiceNumber: true } },
  line: { select: { title: true, category: { select: { name: true } } } },
  project: { select: { code: true, name: true } },
} as const satisfies Prisma.CostEntrySelect;

export type BookedCost = Prisma.CostEntryGetPayload<{ select: typeof BOOKED }>;

/** What was spent on every wedding, for AMPM's books (D-343). RESTRICTED-FINANCE: the caller may read all of it. */
@Injectable()
export class CostBook {
  constructor(private readonly prisma: PrismaService) {}

  /** By the day it was spent, the first first. */
  between({ from, to }: DaySpan, limit: number): Promise<BookedCost[]> {
    return this.prisma.costEntry.findMany({
      where: {
        incurredAt: { gte: storedDay(from), lte: storedDay(to) },
        deletedAt: null,
        project: { isDemo: false, deletedAt: null },
      },
      orderBy: [{ incurredAt: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      take: limit,
      select: BOOKED,
    });
  }
}
