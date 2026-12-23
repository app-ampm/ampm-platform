import { Injectable } from "@nestjs/common";
import { DUE_SOON_DAYS, indiaDate, type PaymentsListQuery, type PaymentsView } from "@ampm/core";

import type { DaySpan } from "../../calendar/calendar-ask.js";
import { PrismaService } from "../../db/prisma.service.js";
import { storedDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";

const WEDDING = { select: { id: true, name: true, code: true } } as const;

const MILESTONE_SELECT = {
  id: true,
  name: true,
  amount: true,
  dueDate: true,
  status: true,
  saidPaidAt: true,
  project: WEDDING,
  invoices: {
    where: { status: { in: ["issued", "partially_paid", "paid"] }, deletedAt: null },
    select: { invoiceNumber: true },
  },
} as const satisfies Prisma.PaymentMilestoneSelect;

const BILL_SELECT = {
  id: true,
  direction: true,
  vendorName: true,
  invoiceNumber: true,
  totalAmount: true,
  dueDate: true,
  status: true,
  project: WEDDING,
  hotel: { select: { name: true } },
} as const satisfies Prisma.InvoiceSelect;

export type OwedMilestoneRow = Prisma.PaymentMilestoneGetPayload<{
  select: typeof MILESTONE_SELECT;
}>;
export type OwedBillRow = Prisma.InvoiceGetPayload<{ select: typeof BILL_SELECT }>;

/** What is still owed, by its day. */
export interface OwedSum {
  readonly id: string;
  readonly amount: Prisma.Decimal | null;
  readonly dueDate: Date | null;
}

/** A milestone whose day has passed and that is not paid. */
export interface LateMilestoneRow extends OwedSum {
  readonly projectId: string;
  readonly name: string;
  readonly dueDate: Date;
  readonly saidPaidAt: Date | null;
}

/** A milestone still to be paid, on the day it is due by. */
type PaymentDayRow = Omit<LateMilestoneRow, "amount" | "saidPaidAt">;

/** An invoice a family has and has not paid all of, for its reminders. */
export interface InvoicedMilestone {
  readonly id: string;
  readonly projectId: string;
  readonly dueDate: Date;
  readonly remindedAt: Date | null;
  readonly sentAt: Date | null;
}

/** The days one of the views that are still owed holds. */
function daysOf(view: Exclude<PaymentsView, "paid">, now: Date): Prisma.DateTimeFilter {
  const today = indiaDate(now);
  const soon = indiaDate(now, DUE_SOON_DAYS);
  if (view === "late") return { lt: today };
  return view === "soon" ? { gte: today, lte: soon } : { gt: soon };
}

const SOONEST = [{ dueDate: { sort: "asc", nulls: "last" } }, { id: "asc" }] as const;
const LATEST = [{ dueDate: { sort: "desc", nulls: "last" } }, { id: "desc" }] as const;

const pageOf = <T extends { readonly id: string }>(found: T[], limit: number) => {
  const rows = found.slice(0, limit);
  return { rows, nextCursor: found.length > limit ? (rows.at(-1)?.id ?? null) : null };
};

const paged = ({ cursor, limit }: PaymentsListQuery) => ({
  take: limit + 1,
  ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
});

/** The milestones of one view; what has no day yet is due some later day. */
function milestonesIn(view: PaymentsView, now: Date): Prisma.PaymentMilestoneWhereInput {
  if (view === "paid") return { status: "paid" };
  const dueDate = daysOf(view, now);
  const days = view === "later" ? { OR: [{ dueDate }, { dueDate: null }] } : { dueDate };
  return { status: { in: ["pending", "invoiced"] }, ...days };
}

function billsIn(view: PaymentsView, now: Date): Prisma.InvoiceWhereInput {
  if (view === "paid") return { status: "paid" };
  return { status: { in: ["issued", "partially_paid"] }, dueDate: daysOf(view, now) };
}

/** What is owed over every wedding (TW-82, D-325): every read takes the scope its service worked out. */
@Injectable()
export class OwedRepository {
  constructor(private readonly prisma: PrismaService) {}

  async milestones(scope: Prisma.PaymentMilestoneWhereInput, query: PaymentsListQuery, now: Date) {
    const { view, limit } = query;
    const found = await this.prisma.paymentMilestone.findMany({
      where: { AND: [scope, milestonesIn(view, now)] },
      orderBy: view === "paid" ? [...LATEST] : [...SOONEST],
      ...paged(query),
      select: MILESTONE_SELECT,
    });
    return pageOf(found, limit);
  }

  async bills(scope: Prisma.InvoiceWhereInput, query: PaymentsListQuery, now: Date) {
    const { view, limit } = query;
    const found = await this.prisma.invoice.findMany({
      where: { AND: [scope, billsIn(view, now)] },
      orderBy: [{ dueDate: view === "paid" ? "desc" : "asc" }, { id: "asc" }],
      ...paged(query),
      select: BILL_SELECT,
    });
    return pageOf(found, limit);
  }

  /** What the families of these weddings have not paid by its day, the longest late first. */
  async lateMilestones(
    scope: Prisma.PaymentMilestoneWhereInput,
    projectIds: readonly string[],
    now: Date,
  ): Promise<LateMilestoneRow[]> {
    const rows = await this.prisma.paymentMilestone.findMany({
      where: { AND: [scope, milestonesIn("late", now), { projectId: { in: [...projectIds] } }] },
      orderBy: [...SOONEST],
      select: {
        id: true,
        projectId: true,
        name: true,
        amount: true,
        dueDate: true,
        saidPaidAt: true,
      },
    });
    return rows.flatMap(({ dueDate, ...row }) => (dueDate === null ? [] : [{ ...row, dueDate }]));
  }

  /** What the families of these weddings still have to pay by some days, for the team's calendar (D-341). */
  async dueBetween(
    scope: Prisma.PaymentMilestoneWhereInput,
    projectIds: readonly string[],
    { from, to }: DaySpan,
  ): Promise<PaymentDayRow[]> {
    const rows = await this.prisma.paymentMilestone.findMany({
      where: {
        AND: [scope, { projectId: { in: [...projectIds] } }],
        status: { in: ["pending", "invoiced"] },
        dueDate: { gte: storedDay(from), lte: storedDay(to) },
      },
      orderBy: [...SOONEST],
      select: { id: true, projectId: true, name: true, dueDate: true },
    });
    return rows.flatMap(({ dueDate, ...row }) => (dueDate === null ? [] : [{ ...row, dueDate }]));
  }

  /** Every milestone still owed, by its amount and its day, and how many are paid. */
  async milestoneSums(
    scope: Prisma.PaymentMilestoneWhereInput,
  ): Promise<{ owed: OwedSum[]; paid: number }> {
    const [owed, paid] = await Promise.all([
      this.prisma.paymentMilestone.findMany({
        where: { AND: [scope, { status: { in: ["pending", "invoiced"] } }] },
        select: { id: true, amount: true, dueDate: true },
      }),
      this.prisma.paymentMilestone.count({ where: { AND: [scope, { status: "paid" }] } }),
    ]);
    return { owed, paid };
  }

  async billSums(scope: Prisma.InvoiceWhereInput): Promise<{ owed: OwedSum[]; paid: number }> {
    const [owed, paid] = await Promise.all([
      this.prisma.invoice.findMany({
        where: { AND: [scope, { status: { in: ["issued", "partially_paid"] } }] },
        select: { id: true, totalAmount: true, dueDate: true },
      }),
      this.prisma.invoice.count({ where: { AND: [scope, { status: "paid" }] } }),
    ]);
    return { owed: owed.map(({ totalAmount, ...row }) => ({ ...row, amount: totalAmount })), paid };
  }

  /**
   * The invoices families have and owe on that are due by a day, on weddings that are under way. One they say they
   * have paid is Finance's to look for first (D-326).
   */
  async invoiced(dueBy: Date): Promise<InvoicedMilestone[]> {
    const rows = await this.prisma.paymentMilestone.findMany({
      where: {
        status: "invoiced",
        saidPaidAt: null,
        dueDate: { lte: dueBy },
        deletedAt: null,
        project: { deletedAt: null, isDemo: false, status: { notIn: ["on_hold", "closed"] } },
      },
      orderBy: [{ dueDate: "asc" }, { id: "asc" }],
      select: {
        id: true,
        projectId: true,
        dueDate: true,
        remindedAt: true,
        invoices: {
          where: { status: { in: ["issued", "partially_paid"] }, deletedAt: null },
          select: { sentAt: true },
        },
      },
    });
    return rows.flatMap(({ dueDate, invoices, ...row }) =>
      dueDate === null ? [] : [{ ...row, dueDate, sentAt: invoices[0]?.sentAt ?? null }],
    );
  }
}
