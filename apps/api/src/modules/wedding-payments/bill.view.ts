import type { WeddingBill, WeddingBillList } from "@ampm/core";

import { toInternalMoney } from "../../common/money.js";
import { isoDay } from "../../db/stored-times.js";
import { Prisma } from "../../generated/prisma/client.js";
import type { LedgerEntry } from "../crm/ledger/wedding-ledger.js";
import type { InvoiceRow } from "./invoices.repository.js";
import { movedOn } from "./payment-standing.js";
import { toInvoiceFile, toPaymentEntry } from "./wedding-payments.view.js";

/** The side a bill is from. */
export const sideOfBill = ({ direction }: Pick<InvoiceRow, "direction">) =>
  direction === "received_from_hotel" ? "hotel" : "vendor";

/** Whom a bill is from, by name. */
export const supplierOf = ({ hotel, vendorName }: Pick<InvoiceRow, "hotel" | "vendorName">) =>
  hotel?.name ?? vendorName ?? "";

/** What the bills of a wedding are read with: the line each is on, and everything that was paid. */
export interface BillParts {
  readonly lines: ReadonlyMap<string, { readonly id: string; readonly title: string }>;
  readonly entries: readonly LedgerEntry[];
}

/** A hotel's or a vendor's bill, every amount of it AMPM's own (RESTRICTED-FINANCE). */
function toBill(row: InvoiceRow, { lines, entries }: BillParts): WeddingBill {
  const paid = entries.filter(({ relatedId }) => relatedId === row.id);
  return {
    id: row.id,
    party: sideOfBill(row),
    supplier: { hotelId: row.hotelId, optionId: row.vendorAssignmentId, name: supplierOf(row) },
    number: row.invoiceNumber,
    issueDate: isoDay(row.issueDate),
    dueDate: isoDay(row.dueDate),
    cost: toInternalMoney(row.totalAmount),
    status: row.status,
    file: toInvoiceFile(row),
    cancelReason: row.cancelReason,
    internalNotes: row.internalNotes,
    line: lines.get(row.id) ?? null,
    paid: toInternalMoney(movedOn(paid)),
    payments: paid.map((entry) => toPaymentEntry(entry, toInternalMoney(entry.amount))),
  };
}

const isOwed = ({ status }: InvoiceRow): boolean => status !== "paid" && status !== "cancelled";

/** The bills a reader may see: what is owed first, the soonest due first, and then the rest. */
export function toBillList(rows: readonly InvoiceRow[], parts: BillParts): WeddingBillList {
  const standing = rows.filter(({ status }) => status !== "cancelled");
  const billed = standing.reduce<Prisma.Decimal>(
    (sum, { totalAmount }) => sum.plus(totalAmount),
    new Prisma.Decimal(0),
  );
  const inOrder = [...rows.filter(isOwed), ...rows.filter((row) => !isOwed(row))];
  return {
    items: inOrder.map((row) => toBill(row, parts)),
    totals: {
      billed: toInternalMoney(billed),
      paid: toInternalMoney(movedOn(parts.entries)),
    },
  };
}
