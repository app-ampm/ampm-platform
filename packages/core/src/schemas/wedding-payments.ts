import { z } from "zod";

import { isoDateTime, money, storableText, uuid } from "./common.js";
import {
  hasInvoiceDaysInOrder,
  INVOICE_DAYS_IN_ORDER,
  invoiceFile,
  invoiceTermFields,
  isSomeChange,
  NO_CHANGE_MESSAGE,
  paidAmount,
  paymentDay,
  paymentEntry,
} from "./payment-entries.js";
import { invoiceStatus, milestoneStatus } from "./payment-standing.js";

/*
 * What a wedding's client pays AMPM (TW-81, TW-82, D-325): in milestones, each with the invoice AMPM made in its
 * accounts software and what was paid on it. AMPM's platform makes no invoice of its own (Q16): it keeps the
 * number, the days, the amount and the PDF. These are the team's models; the family's are `family-payments.ts`.
 */

/** The most milestones one wedding holds: they are read whole. */
export const MAX_PAYMENT_MILESTONES = 40;

/** An invoice of AMPM's as the team keeps it. */
export const issuedInvoice = z.object({
  id: uuid,
  number: z.string(),
  issueDate: z.iso.date(),
  dueDate: z.iso.date(),
  amount: money,
  status: invoiceStatus,
  /** When it went to the family; null while it is a draft. */
  sentAt: isoDateTime.nullable(),
  file: invoiceFile.nullable(),
  /** Why it was cancelled; null while it stands. */
  cancelReason: z.string().nullable(),
  internalNotes: z.string().nullable(),
});
export type IssuedInvoice = z.infer<typeof issuedInvoice>;

/** Money the client paid, with what AMPM gave back of it. */
export const receivedPayment = paymentEntry.extend({ refunds: z.array(paymentEntry) });
export type ReceivedPayment = z.infer<typeof receivedPayment>;

export const paymentMilestone = z.object({
  id: uuid,
  name: z.string(),
  /** Null while it is only "the rest", which the final account settles. */
  amount: money.nullable(),
  /** Null while it has no day yet. */
  dueDate: z.iso.date().nullable(),
  status: milestoneStatus,
  /** Why AMPM let it go; null while it is owed. */
  waiveReason: z.string().nullable(),
  /** What the client has paid on it, less what was given back. */
  received: money,
  /** When the family was last reminded of it. */
  remindedAt: isoDateTime.nullable(),
  /** One of the family said it is paid, and AMPM has not found the money or asked again since. */
  saidPaid: z.object({ at: isoDateTime, by: z.string().nullable() }).nullable(),
  /** The invoice that stands for it, a draft included; null when there is none. */
  invoice: issuedInvoice.nullable(),
  payments: z.array(receivedPayment),
});
export type PaymentMilestone = z.infer<typeof paymentMilestone>;

/**
 * Everything the client pays for their wedding, in the order it falls due; what has no day comes last. Every
 * change of any of it answers with all of it, since one payment moves the milestone, its invoice and the totals.
 */
export const weddingPayments = z.object({
  /** What the family writes on a bank transfer: the wedding's own code. */
  reference: z.string(),
  milestones: z.array(paymentMilestone),
  /** The invoices that were cancelled, the latest first, each with the milestone it was for. */
  cancelled: z.array(issuedInvoice.extend({ milestoneName: z.string() })),
  totals: z.object({
    /** Every milestone with an amount that AMPM has not let go. */
    asked: money,
    /** What the invoices that went out come to. */
    invoiced: money,
    received: money,
  }),
});
export type WeddingPayments = z.infer<typeof weddingPayments>;

const milestoneFields = {
  name: storableText().min(1, "Give the milestone a name").max(255),
  amount: paidAmount.nullable(),
  dueDate: paymentDay.nullable(),
};

export const milestoneCreateRequest = z
  .object({
    ...milestoneFields,
    amount: milestoneFields.amount.default(null),
    dueDate: milestoneFields.dueDate.default(null),
  })
  .strict();
export type MilestoneCreateRequest = z.infer<typeof milestoneCreateRequest>;
export type MilestoneCreateInput = z.input<typeof milestoneCreateRequest>;

/** Change one. Its amount and its day are its invoice's while one stands. */
export const milestoneUpdateRequest = z
  .object(milestoneFields)
  .partial()
  .strict()
  .refine(isSomeChange, NO_CHANGE_MESSAGE);
export type MilestoneUpdateRequest = z.infer<typeof milestoneUpdateRequest>;

/** Write down an invoice made in AMPM's accounts software. It waits as a draft until it is sent. */
export const issuedInvoiceRequest = z
  .object({ ...invoiceTermFields, internalNotes: invoiceTermFields.internalNotes.default(null) })
  .strict()
  .refine(hasInvoiceDaysInOrder, INVOICE_DAYS_IN_ORDER);
export type IssuedInvoiceRequest = z.infer<typeof issuedInvoiceRequest>;
export type IssuedInvoiceInput = z.input<typeof issuedInvoiceRequest>;

/** Change a draft. Once it has gone out only its notes and a newer copy of its PDF may change. */
export const issuedInvoiceUpdateRequest = z
  .object(invoiceTermFields)
  .partial()
  .strict()
  .refine(isSomeChange, NO_CHANGE_MESSAGE)
  .refine(hasInvoiceDaysInOrder, INVOICE_DAYS_IN_ORDER);
export type IssuedInvoiceUpdateRequest = z.infer<typeof issuedInvoiceUpdateRequest>;
