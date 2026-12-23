import { z } from "zod";

import { budgetSide } from "./budget.js";
import { money, uuid } from "./common.js";
import { contractSupplier } from "./contracts.js";
import {
  hasInvoiceDaysInOrder,
  INVOICE_DAYS_IN_ORDER,
  invoiceFile,
  invoiceTermFields,
  isSomeChange,
  NO_CHANGE_MESSAGE,
  paymentEntry,
} from "./payment-entries.js";
import { invoiceStatus } from "./payment-standing.js";

/*
 * What hotels and vendors ask AMPM to pay for a wedding, and what AMPM paid them (TW-81, GP-17, D-325).
 * RESTRICTED-FINANCE throughout: none of it is ever part of an answer to a client (A-4).
 */

/** The most bills one wedding holds: they are read whole. */
export const MAX_WEDDING_BILLS = 300;

export const weddingBill = z.object({
  id: uuid,
  party: budgetSide,
  supplier: z.object({
    /** The hotel; null for a vendor, whom AMPM keeps by name alone until it has a list of them. */
    hotelId: uuid.nullable(),
    name: z.string(),
  }),
  number: z.string(),
  issueDate: z.iso.date(),
  dueDate: z.iso.date(),
  /** What they ask for, tax and all. */
  cost: money,
  status: invoiceStatus,
  file: invoiceFile.nullable(),
  cancelReason: z.string().nullable(),
  internalNotes: z.string().nullable(),
  /** The line of the budget it was written down on as spent; null when it was on none. */
  line: z.object({ id: uuid, title: z.string() }).nullable(),
  /** What AMPM has paid of it. */
  paid: money,
  payments: z.array(paymentEntry),
});
export type WeddingBill = z.infer<typeof weddingBill>;

/** Those the reader may see, the soonest due first; what is paid or cancelled comes last. */
export const weddingBillList = z.object({
  items: z.array(weddingBill),
  /** What the bills that stand come to, and what was paid of them. */
  totals: z.object({ billed: money, paid: money }),
});
export type WeddingBillList = z.infer<typeof weddingBillList>;

const { amount: cost, ...printed } = invoiceTermFields;
const billFields = {
  ...printed,
  cost,
  supplier: contractSupplier,
  /** A line of the budget bought from that side: the bill is then also what was spent on it. */
  lineId: uuid.nullable(),
};

export const weddingBillRequest = z
  .object({
    ...billFields,
    internalNotes: billFields.internalNotes.default(null),
    lineId: billFields.lineId.default(null),
  })
  .strict()
  .refine(hasInvoiceDaysInOrder, INVOICE_DAYS_IN_ORDER);
export type WeddingBillRequest = z.infer<typeof weddingBillRequest>;
export type WeddingBillInput = z.input<typeof weddingBillRequest>;

/** Change one. What is printed on it stands once something was paid of it. */
export const weddingBillUpdateRequest = z
  .object(billFields)
  .partial()
  .strict()
  .refine(isSomeChange, NO_CHANGE_MESSAGE)
  .refine(hasInvoiceDaysInOrder, INVOICE_DAYS_IN_ORDER);
export type WeddingBillUpdateRequest = z.infer<typeof weddingBillUpdateRequest>;
