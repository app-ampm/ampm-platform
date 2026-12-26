import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import { storedDay } from "../../../db/stored-times.js";
import type { Prisma } from "../../../generated/prisma/client.js";

const ENTRY_SELECT = {
  id: true,
  description: true,
  amount: true,
  incurredAt: true,
  createdBy: true,
  updatedAt: true,
  budgetLineId: true,
  invoiceId: true,
  invoice: { select: { invoiceNumber: true } },
} as const satisfies Prisma.CostEntrySelect;

const INVOICE_COST_SELECT = {
  ...ENTRY_SELECT,
  line: { select: { id: true, title: true, deletedAt: true } },
} as const satisfies Prisma.CostEntrySelect;

/** A cost that came from an invoice, with the line it is on. */
export type InvoiceCostRow = Prisma.CostEntryGetPayload<{ select: typeof INVOICE_COST_SELECT }>;

type EntryRow = Prisma.CostEntryGetPayload<{ select: typeof ENTRY_SELECT }>;

/** One cost, with the name of whoever wrote it down. */
export type CostEntryRow = EntryRow & { readonly by: string | null };

/** What is written of one: its amount in rupees, to the paisa, and its day as "2027-11-20". */
export interface CostEntryData {
  readonly description: string;
  readonly amount: string;
  readonly incurredAt: string;
}

const inColumns = ({ incurredAt, ...rest }: Partial<CostEntryData>) => ({
  ...rest,
  ...(incurredAt === undefined ? {} : { incurredAt: storedDay(incurredAt) }),
});

/** Queries on `cost_entries`. The caller has shown that it reaches the costs of the line they are on. */
@Injectable()
export class CostEntriesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The line's costs, the newest first. Names come from the users table, the recorded read shortcut (D-063). */
  async on(
    budgetLineId: string,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<CostEntryRow[]> {
    const rows = await tx.costEntry.findMany({
      where: { budgetLineId, deletedAt: null },
      orderBy: [{ incurredAt: "desc" }, { createdAt: "desc" }, { id: "desc" }],
      select: ENTRY_SELECT,
    });
    const ids = [...new Set(rows.flatMap(({ createdBy }) => createdBy ?? []))];
    const people = await tx.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true },
    });
    const names = new Map(people.map(({ id, name }) => [id, name]));
    return rows.map((row) => ({ ...row, by: names.get(row.createdBy ?? "") ?? null }));
  }

  count(budgetLineId: string, tx: Prisma.TransactionClient): Promise<number> {
    return tx.costEntry.count({ where: { budgetLineId, deletedAt: null } });
  }

  find(budgetLineId: string, id: string, tx: Prisma.TransactionClient): Promise<EntryRow | null> {
    return tx.costEntry.findFirst({
      where: { id, budgetLineId, deletedAt: null },
      select: ENTRY_SELECT,
    });
  }

  /** The costs that came from these invoices, each with its line's name. */
  fromInvoices(
    invoiceIds: readonly string[],
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<InvoiceCostRow[]> {
    return tx.costEntry.findMany({
      where: { invoiceId: { in: [...invoiceIds] }, deletedAt: null },
      select: INVOICE_COST_SELECT,
    });
  }

  async create(
    { incurredAt, ...data }: CostEntryData,
    on: {
      readonly projectId: string;
      readonly budgetLineId: string;
      readonly createdBy: string;
      readonly invoiceId?: string;
    },
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    const entry = { ...data, ...on, incurredAt: storedDay(incurredAt) };
    return (await tx.costEntry.create({ data: entry, select: { id: true } })).id;
  }

  async update(
    id: string,
    patch: Partial<CostEntryData> & { readonly budgetLineId?: string; readonly deletedAt?: Date },
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.costEntry.update({
      where: { id },
      data: { ...inColumns(patch), updatedBy: actorId },
    });
  }
}
