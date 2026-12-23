import { z } from "zod";

import { budgetSide } from "./budget.js";
import { cursorQuery, isoDateTime, money, page, uuid } from "./common.js";
import { invoiceStatus, milestoneStatus } from "./payment-standing.js";

/*
 * What is owed over every wedding (TW-82, D-325): what clients owe AMPM, and what AMPM owes hotels and vendors,
 * each in the same four views. Two lists and two models, because the second is never a client's figure (A-4).
 */

/** Late, due within `DUE_SOON_DAYS`, due after that or on no day yet, and settled. */
export const paymentsView = z.enum(["late", "soon", "later", "paid"]);
export type PaymentsView = z.infer<typeof paymentsView>;

/** How far ahead "soon" looks. */
export const DUE_SOON_DAYS = 30;

const wedding = z.object({ id: uuid, name: z.string(), code: z.string() });

export const dueMilestone = z.object({
  id: uuid,
  wedding,
  name: z.string(),
  amount: money.nullable(),
  dueDate: z.iso.date().nullable(),
  status: milestoneStatus,
  received: money,
  /** The number of the invoice that went out for it; null while none has. */
  invoiceNumber: z.string().nullable(),
  /** When the family said it is paid, while Finance has still to find the money. */
  saidPaidAt: isoDateTime.nullable(),
});
export type DueMilestone = z.infer<typeof dueMilestone>;

export const dueBill = z.object({
  id: uuid,
  wedding,
  party: budgetSide,
  supplierName: z.string(),
  number: z.string(),
  cost: money,
  dueDate: z.iso.date(),
  status: invoiceStatus,
  paid: money,
});
export type DueBill = z.infer<typeof dueBill>;

/** How many each view holds, and what is still owed on them. */
const due = z.object({ count: z.number().int().nonnegative(), owed: money });
const counted = { late: due, soon: due, later: due, paid: z.number().int().nonnegative() };

export const dueMilestoneList = page(dueMilestone).extend({ views: z.object(counted) });
export type DueMilestoneList = z.infer<typeof dueMilestoneList>;
export const dueBillList = page(dueBill).extend({ views: z.object(counted) });
export type DueBillList = z.infer<typeof dueBillList>;
export type PaymentsViews = DueMilestoneList["views"];

export const paymentsListQuery = cursorQuery
  .extend({ cursor: uuid.optional(), view: paymentsView.default("late") })
  .strict();
export type PaymentsListQuery = z.infer<typeof paymentsListQuery>;
export type PaymentsListInput = z.input<typeof paymentsListQuery>;
