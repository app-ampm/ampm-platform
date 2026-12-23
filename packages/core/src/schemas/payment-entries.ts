import { z } from "zod";

import { MAX_BUDGET_AMOUNT } from "./budget.js";
import { isoDateTime, money, storableText, uuid } from "./common.js";
import { paymentMethod } from "./payments.js";

/*
 * Money that came in or went out for a wedding, written down by hand (D-325): nothing about a wedding is paid
 * online in the first release (Q4, Q10). The words that milestones and bills share.
 */

/** How money moves outside the app: every method but the gateway's. */
export const handPaymentMethod = paymentMethod.exclude(["gateway"]);
export type HandPaymentMethod = z.infer<typeof handPaymentMethod>;

/** The most payments one milestone or one bill holds: they are read whole. */
export const MAX_PAYMENTS_EACH = 50;

/** An amount somebody asks for or pays: always above zero. */
export const paidAmount = money.refine(
  ({ minor }) => minor > 0 && minor <= MAX_BUDGET_AMOUNT,
  "Enter an amount above zero",
);

export const paymentDay = z.iso.date("Enter the day");
export const paymentNotes = storableText()
  .max(10_000)
  .nullable()
  .transform((text) => text || null);
/** Why something was let go or cancelled; the team reads it and nobody else. */
export const paymentReason = z
  .object({ reason: storableText().min(1, "Say why").max(1000) })
  .strict();
export type PaymentReason = z.infer<typeof paymentReason>;

/** One payment as the team reads it, with the bank's own reference (D-262). */
export const paymentEntry = z.object({
  id: uuid,
  amount: money,
  paidOn: z.iso.date(),
  method: paymentMethod,
  reference: z.string().nullable(),
  /** Who wrote it down; null for an account that is gone. */
  by: z.string().nullable(),
});
export type PaymentEntry = z.infer<typeof paymentEntry>;

/** Write down money that has moved. A day still to come is refused. */
export const paymentEntryRequest = z
  .object({
    amount: paidAmount,
    paidOn: paymentDay,
    method: handPaymentMethod.default("bank_transfer"),
    /** What the bank printed on it: a UTR, a UPI id, a cheque number; a receipt's number for cash. */
    reference: storableText().min(1, "Enter the bank’s reference").max(255),
  })
  .strict();
export type PaymentEntryRequest = z.infer<typeof paymentEntryRequest>;
export type PaymentEntryInput = z.input<typeof paymentEntryRequest>;

/** The PDF of an invoice, opened through a link of its own. */
export const invoiceFile = z.object({
  id: uuid,
  versionNumber: z.number().int(),
  addedAt: isoDateTime,
});
export type InvoiceFile = z.infer<typeof invoiceFile>;

/** The number, the days and the amount printed on an invoice, whoever made it. */
export const invoiceTermFields = {
  number: storableText().min(1, "Enter the invoice’s number").max(100),
  issueDate: paymentDay,
  dueDate: paymentDay,
  /** What is to be paid, tax and all. */
  amount: paidAmount,
  internalNotes: paymentNotes,
};

export const INVOICE_DAYS_MESSAGE = "It can’t be due before its own date";

/** For a request that carries both days. */
export const hasInvoiceDaysInOrder = ({
  issueDate,
  dueDate,
}: {
  readonly issueDate?: string | undefined;
  readonly dueDate?: string | undefined;
}): boolean => issueDate === undefined || dueDate === undefined || dueDate >= issueDate;

export const INVOICE_DAYS_IN_ORDER = { path: ["dueDate"], message: INVOICE_DAYS_MESSAGE };

/** Refuses a change that changes nothing. */
export const isSomeChange = (request: object): boolean => Object.keys(request).length > 0;
export const NO_CHANGE_MESSAGE = "Nothing to change";
