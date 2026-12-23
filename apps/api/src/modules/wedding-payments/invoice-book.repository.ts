import { Injectable } from "@nestjs/common";

import type { DaySpan } from "../../calendar/calendar-ask.js";
import { PrismaService } from "../../db/prisma.service.js";
import { storedDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";

const BOOKED = {
  id: true,
  direction: true,
  paymentMilestoneId: true,
  invoiceNumber: true,
  issueDate: true,
  dueDate: true,
  totalAmount: true,
  status: true,
  vendorName: true,
  hotel: { select: { name: true } },
  milestone: { select: { name: true } },
  project: { select: { code: true, name: true, account: { select: { name: true } } } },
} as const satisfies Prisma.InvoiceSelect;

export type BookedInvoiceRow = Prisma.InvoiceGetPayload<{ select: typeof BOOKED }>;

const MILESTONE_NAMED = {
  id: true,
  name: true,
  // The one that stands for it: a cancelled one was replaced, and a draft is not an invoice yet.
  invoices: {
    where: { status: { in: ["issued", "partially_paid", "paid"] }, deletedAt: null },
    select: { invoiceNumber: true },
  },
} as const satisfies Prisma.PaymentMilestoneSelect;

const BILL_NAMED = {
  id: true,
  invoiceNumber: true,
  vendorName: true,
  hotel: { select: { name: true } },
} as const satisfies Prisma.InvoiceSelect;

export type NamedMilestoneRow = Prisma.PaymentMilestoneGetPayload<{
  select: typeof MILESTONE_NAMED;
}>;
export type NamedBillRow = Prisma.InvoiceGetPayload<{ select: typeof BILL_NAMED }>;

/** The invoices of every wedding, for AMPM's books (D-343). The caller has shown that it may read them all. */
@Injectable()
export class InvoiceBookRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Those of these days by their own day, the first first. A cancelled one stays, since its number was used. */
  between({ from, to }: DaySpan, limit: number): Promise<BookedInvoiceRow[]> {
    return this.prisma.invoice.findMany({
      where: {
        issueDate: { gte: storedDay(from), lte: storedDay(to) },
        status: { not: "draft" },
        deletedAt: null,
        project: { isDemo: false, deletedAt: null },
      },
      orderBy: [{ issueDate: "asc" }, { invoiceNumber: "asc" }, { id: "asc" }],
      take: limit,
      select: BOOKED,
    });
  }

  milestones(ids: readonly string[]): Promise<NamedMilestoneRow[]> {
    const where = { id: { in: [...ids] } };
    return this.prisma.paymentMilestone.findMany({ where, select: MILESTONE_NAMED });
  }

  bills(ids: readonly string[]): Promise<NamedBillRow[]> {
    const where = { id: { in: [...ids] } };
    return this.prisma.invoice.findMany({ where, select: BILL_NAMED });
  }
}
