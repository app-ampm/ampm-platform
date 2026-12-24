import type {
  InvoiceFile,
  IssuedInvoice,
  PaymentEntry,
  PaymentMilestone,
  ReceivedPayment,
  WeddingPayments,
} from "@ampm/core";

import { toClientMoney } from "../../common/money.js";
import { isoDay } from "../../db/stored-times.js";
import { Prisma } from "../../generated/prisma/client.js";
import type { LedgerEntry } from "../crm/ledger/wedding-ledger.js";
import type { InvoiceRow } from "./invoices.repository.js";
import type { MilestoneRow } from "./milestones.repository.js";
import { movedOn } from "./payment-standing.js";

/** The day money moved: a payment written down by hand always has one. */
const dayPaid = ({ paidAt, createdAt }: Pick<LedgerEntry, "paidAt" | "createdAt">): string =>
  isoDay(paidAt ?? createdAt);

/** The PDF of an invoice, whoever made it. */
export const toInvoiceFile = ({ document }: Pick<InvoiceRow, "document">): InvoiceFile | null =>
  document && {
    id: document.id,
    versionNumber: document.versionNumber,
    addedAt: document.createdAt.toISOString(),
  };

/** One payment beside its amount, which is a client's figure or AMPM's own, as the caller converts it. */
export const toPaymentEntry = (
  entry: LedgerEntry,
  amount: PaymentEntry["amount"],
): PaymentEntry => ({
  id: entry.id,
  amount,
  paidOn: dayPaid(entry),
  method: entry.method,
  reference: entry.reference,
  by: entry.by,
});

/** What the client paid, each with what was given back of it. */
export const paymentsIn = (
  entries: readonly LedgerEntry[],
): readonly { readonly paid: LedgerEntry; readonly refunds: readonly LedgerEntry[] }[] =>
  entries
    .filter(({ refundOfPaymentId }) => refundOfPaymentId === null)
    .map((paid) => ({
      paid,
      refunds: entries.filter(({ refundOfPaymentId }) => refundOfPaymentId === paid.id),
    }));

const toReceived = (entries: readonly LedgerEntry[]): ReceivedPayment[] =>
  paymentsIn(entries).map(({ paid, refunds }) => ({
    ...toPaymentEntry(paid, toClientMoney(paid.amount)),
    refunds: refunds.map((refund) => toPaymentEntry(refund, toClientMoney(refund.amount))),
  }));

const toIssuedInvoice = (row: InvoiceRow): IssuedInvoice => ({
  id: row.id,
  number: row.invoiceNumber,
  issueDate: isoDay(row.issueDate),
  dueDate: isoDay(row.dueDate),
  amount: toClientMoney(row.totalAmount),
  status: row.status,
  sentAt: row.sentAt?.toISOString() ?? null,
  file: toInvoiceFile(row),
  cancelReason: row.cancelReason,
  internalNotes: row.internalNotes,
});

const toMilestone = (
  row: MilestoneRow,
  invoice: InvoiceRow | null,
  entries: readonly LedgerEntry[],
): PaymentMilestone => ({
  id: row.id,
  name: row.name,
  amount: row.amount && toClientMoney(row.amount),
  dueDate: row.dueDate && isoDay(row.dueDate),
  status: row.status,
  waiveReason: row.waiveReason,
  received: toClientMoney(movedOn(entries)),
  remindedAt: row.remindedAt?.toISOString() ?? null,
  saidPaid: row.saidPaidAt && {
    at: row.saidPaidAt.toISOString(),
    by: row.saidPaidOf?.name ?? null,
  },
  invoice: invoice && toIssuedInvoice(invoice),
  payments: toReceived(entries),
});

const isSent = ({ status }: InvoiceRow): boolean => status !== "draft" && status !== "cancelled";

const sum = (amounts: readonly (Prisma.Decimal | null)[]) =>
  toClientMoney(
    amounts.reduce<Prisma.Decimal>((all, amount) => all.plus(amount ?? 0), new Prisma.Decimal(0)),
  );

/** Everything on a wedding's payments, as its rows hold it. */
export interface WeddingPaymentRows {
  readonly milestones: readonly MilestoneRow[];
  /** AMPM's own invoices alone. */
  readonly invoices: readonly InvoiceRow[];
  readonly entries: readonly LedgerEntry[];
}

/** What the client pays for a wedding, as the team reads it. `code` is what they write on a transfer. */
export function toWeddingPayments(
  code: string,
  { milestones, invoices, entries }: WeddingPaymentRows,
): WeddingPayments {
  const names = new Map(milestones.map(({ id, name }) => [id, name]));
  const standing = new Map(
    invoices
      .filter(({ status }) => status !== "cancelled")
      .map((invoice) => [invoice.paymentMilestoneId, invoice]),
  );
  const cancelled = invoices.filter(({ status }) => status === "cancelled").reverse();
  return {
    reference: code,
    milestones: milestones.map((row) =>
      toMilestone(
        row,
        standing.get(row.id) ?? null,
        entries.filter(({ relatedId }) => relatedId === row.id),
      ),
    ),
    cancelled: cancelled.map((row) => ({
      ...toIssuedInvoice(row),
      milestoneName: names.get(row.paymentMilestoneId ?? "") ?? "",
    })),
    totals: {
      asked: sum(milestones.filter(({ status }) => status !== "waived").map((row) => row.amount)),
      invoiced: sum(invoices.filter(isSent).map(({ totalAmount }) => totalAmount)),
      received: toClientMoney(movedOn(entries)),
    },
  };
}
