import { z } from "zod";

import { payTo } from "./bank-details.js";
import { isoDateTime, money, uuid } from "./common.js";
import { milestoneStatus } from "./payment-standing.js";
import { paymentMethod } from "./payments.js";

/*
 * What a wedding's own family reads of its payments (CP-25, D-325): each milestone, the invoice once AMPM has
 * sent it, and what they paid. Strict and narrow: no draft, no note, no reason, no bank reference, and nothing
 * AMPM paid anybody (AC-36.6, A-4).
 */

export const familyInvoice = z
  .object({
    number: z.string(),
    issueDate: z.iso.date(),
    dueDate: z.iso.date(),
    amount: money,
  })
  .strict();
export type FamilyInvoice = z.infer<typeof familyInvoice>;

export const familyPayment = z
  .object({
    id: uuid,
    amount: money,
    paidOn: z.iso.date(),
    method: paymentMethod,
    /** What AMPM gave back of it. */
    givenBack: money,
  })
  .strict();
export type FamilyPayment = z.infer<typeof familyPayment>;

export const familyMilestone = z
  .object({
    id: uuid,
    /** Which one of how many it is, in the order they fall due. */
    position: z.number().int().positive(),
    of: z.number().int().positive(),
    name: z.string(),
    amount: money.nullable(),
    dueDate: z.iso.date().nullable(),
    status: milestoneStatus,
    received: money,
    /** When one of them said it is paid; null once AMPM has written that money down, or asked again. */
    saidPaidAt: isoDateTime.nullable(),
    invoice: familyInvoice.nullable(),
    payments: z.array(familyPayment),
  })
  .strict();
export type FamilyMilestone = z.infer<typeof familyMilestone>;

export const familyPayments = z
  .object({
    /** What to write on a bank transfer, so AMPM knows whose it is. */
    reference: z.string(),
    /** AMPM's account, while an invoice waits to be paid; null when none does or AMPM has not filled it in. */
    payTo: payTo.nullable(),
    milestones: z.array(familyMilestone),
  })
  .strict();
export type FamilyPayments = z.infer<typeof familyPayments>;

/** One milestone on a page of its own, which a notice opens: with its wedding, since they may have two. */
export const familyMilestonePage = z
  .object({
    wedding: z.object({ id: uuid, name: z.string() }).strict(),
    reference: z.string(),
    payTo: payTo.nullable(),
    milestone: familyMilestone,
  })
  .strict();
export type FamilyMilestonePage = z.infer<typeof familyMilestonePage>;
