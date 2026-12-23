import type { FamilyInvoice, FamilyMilestone, FamilyPayment } from "@ampm/core";

import { toClientMoney } from "../../common/money.js";
import { isoDay } from "../../db/stored-times.js";
import { Prisma } from "../../generated/prisma/client.js";
import type { InvoiceRow } from "./invoices.repository.js";
import { movedOn } from "./payment-standing.js";
import type { WeddingPaymentRows } from "./wedding-payments.view.js";
import { paymentsIn } from "./wedding-payments.view.js";

/** An invoice the family has: a draft, or one that was cancelled, is AMPM's own business. */
export const isTheirs = ({ status }: Pick<InvoiceRow, "status">): boolean =>
  status !== "draft" && status !== "cancelled";

const toFamilyInvoice = (row: InvoiceRow): FamilyInvoice => ({
  number: row.invoiceNumber,
  issueDate: isoDay(row.issueDate),
  dueDate: isoDay(row.dueDate),
  amount: toClientMoney(row.totalAmount),
});

const toFamilyPayments = (entries: WeddingPaymentRows["entries"]): FamilyPayment[] =>
  paymentsIn(entries).map(({ paid, refunds }) => ({
    id: paid.id,
    amount: toClientMoney(paid.amount),
    paidOn: isoDay(paid.paidAt ?? paid.createdAt),
    method: paid.method,
    givenBack: toClientMoney(
      refunds.reduce<Prisma.Decimal>((sum, { amount }) => sum.plus(amount), new Prisma.Decimal(0)),
    ),
  }));

/** What a wedding's own family reads of its payments, field by field (AC-36.6): never a row spread. */
export function toFamilyMilestones({
  milestones,
  invoices,
  entries,
}: WeddingPaymentRows): FamilyMilestone[] {
  return milestones.map((row, index) => {
    const paid = entries.filter(({ relatedId }) => relatedId === row.id);
    const invoice = invoices.find((one) => one.paymentMilestoneId === row.id && isTheirs(one));
    return {
      id: row.id,
      position: index + 1,
      of: milestones.length,
      name: row.name,
      amount: row.amount && toClientMoney(row.amount),
      dueDate: row.dueDate && isoDay(row.dueDate),
      status: row.status,
      received: toClientMoney(movedOn(paid)),
      saidPaidAt: row.saidPaidAt?.toISOString() ?? null,
      invoice: invoice ? toFamilyInvoice(invoice) : null,
      payments: toFamilyPayments(paid),
    };
  });
}
