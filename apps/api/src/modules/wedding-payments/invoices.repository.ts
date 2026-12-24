import { Injectable } from "@nestjs/common";
import type { BudgetSide, InvoiceStatus } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { storedDay } from "../../db/stored-times.js";
import type { InvoiceDirection, Prisma } from "../../generated/prisma/client.js";
import type { SupplierColumns } from "../budget/contracts/paper-suppliers.service.js";

const INVOICE_SELECT = {
  id: true,
  projectId: true,
  direction: true,
  paymentMilestoneId: true,
  hotelId: true,
  vendorAssignmentId: true,
  vendorName: true,
  invoiceNumber: true,
  issueDate: true,
  dueDate: true,
  totalAmount: true,
  status: true,
  sentAt: true,
  documentId: true,
  cancelReason: true,
  internalNotes: true,
  hotel: { select: { name: true } },
  document: { select: { id: true, versionNumber: true, createdAt: true } },
  project: { select: { accountId: true } },
} as const satisfies Prisma.InvoiceSelect;

export type InvoiceRow = Prisma.InvoiceGetPayload<{ select: typeof INVOICE_SELECT }>;

/** Where a bill stands and when it is due, and not what it comes to. */
const BILL_STANDING = {
  vendorAssignmentId: true,
  status: true,
  dueDate: true,
} as const satisfies Prisma.InvoiceSelect;

export type VendorBillRow = Prisma.InvoiceGetPayload<{ select: typeof BILL_STANDING }>;

/** What is printed on an invoice, whoever made it: rupees to the paisa, and days as "2027-01-15". */
export interface InvoiceTerms {
  readonly invoiceNumber: string;
  readonly issueDate: string;
  readonly dueDate: string;
  readonly totalAmount: string;
  readonly internalNotes: string | null;
}

export type InvoiceData = InvoiceTerms & SupplierColumns;

type InvoicePatch = Partial<InvoiceData> & {
  readonly status?: InvoiceStatus;
  readonly sentAt?: Date;
  readonly documentId?: string;
  readonly cancelReason?: string;
};

/** The side a received invoice comes from, as its direction names it. */
export const receivedFrom = (side: BudgetSide): InvoiceDirection =>
  side === "hotel" ? "received_from_hotel" : "received_from_vendor";

const inColumns = <T extends Pick<InvoicePatch, "issueDate" | "dueDate">>({
  issueDate,
  dueDate,
  ...rest
}: T) => ({
  ...rest,
  ...(issueDate === undefined ? {} : { issueDate: storedDay(issueDate) }),
  ...(dueDate === undefined ? {} : { dueDate: storedDay(dueDate) }),
});

/** Queries on `invoices`. The caller has shown that it reaches the wedding, and names whose it may read. */
@Injectable()
export class InvoicesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** A wedding's, the soonest due first. */
  list(
    projectId: string,
    directions: readonly InvoiceDirection[],
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<InvoiceRow[]> {
    return tx.invoice.findMany({
      where: { projectId, direction: { in: [...directions] }, deletedAt: null },
      orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      select: INVOICE_SELECT,
    });
  }

  find(
    projectId: string,
    id: string,
    directions: readonly InvoiceDirection[],
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<InvoiceRow | null> {
    return tx.invoice.findFirst({
      where: { id, projectId, direction: { in: [...directions] }, deletedAt: null },
      select: INVOICE_SELECT,
    });
  }

  /** The one that stands for a milestone, a draft included. */
  standingFor(
    paymentMilestoneId: string,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<InvoiceRow | null> {
    return tx.invoice.findFirst({
      where: { paymentMilestoneId, status: { not: "cancelled" }, deletedAt: null },
      select: INVOICE_SELECT,
    });
  }

  /** Those from these vendors of a wedding, whatever became of each: money that went out for one stays paid. */
  ofVendors(
    optionIds: readonly string[],
  ): Promise<{ readonly id: string; readonly vendorAssignmentId: string | null }[]> {
    return this.prisma.invoice.findMany({
      where: { vendorAssignmentId: { in: [...optionIds] }, deletedAt: null },
      select: { id: true, vendorAssignmentId: true },
    });
  }

  /** Where these vendors' invoices stand, and when each is due; a draft and a cancelled one ask for nothing. */
  owedToVendors(optionIds: readonly string[]): Promise<VendorBillRow[]> {
    return this.prisma.invoice.findMany({
      where: {
        vendorAssignmentId: { in: [...optionIds] },
        status: { in: ["issued", "partially_paid", "paid"] },
        deletedAt: null,
      },
      select: BILL_STANDING,
    });
  }

  count(where: Prisma.InvoiceWhereInput, tx: Prisma.TransactionClient): Promise<number> {
    return tx.invoice.count({ where: { ...where, deletedAt: null } });
  }

  async create(
    invoice: InvoiceData & {
      readonly projectId: string;
      readonly direction: InvoiceDirection;
      readonly paymentMilestoneId: string | null;
      readonly status: InvoiceStatus;
    },
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    const { issueDate, dueDate, ...rest } = invoice;
    const days = { issueDate: storedDay(issueDate), dueDate: storedDay(dueDate) };
    const data = { ...rest, ...days, createdBy: actorId };
    return (await tx.invoice.create({ data, select: { id: true } })).id;
  }

  async update(
    id: string,
    patch: InvoicePatch,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.invoice.update({ where: { id }, data: { ...inColumns(patch), updatedBy: actorId } });
  }
}
