import { z } from "zod";

import { hasDayPassed } from "../dates.js";
import type { Money } from "./common.js";

/*
 * Where a wedding's payments stand (module G, phase 2 slice 3d, D-325): the words its milestones, its invoices
 * and the bills of hotels and vendors share. Who may move them is permission-matrix §7. Whether one is late is
 * worked out from its day, so it is right on the day itself and there is nothing to keep in step.
 */

/** Where a payment milestone stands. `waived` is one AMPM let go: nothing is owed on it any more. */
export const milestoneStatus = z.enum(["pending", "invoiced", "paid", "waived"]);
export type MilestoneStatus = z.infer<typeof milestoneStatus>;

/** Where an invoice stands: one of AMPM's own, or one from a hotel or a vendor, which is never a draft. */
export const invoiceStatus = z.enum(["draft", "issued", "partially_paid", "paid", "cancelled"]);
export type InvoiceStatus = z.infer<typeof invoiceStatus>;

/** What there is to pay and by when; no day, or no amount, until somebody says. */
interface Due {
  readonly dueDate: string | null;
  readonly status: MilestoneStatus | InvoiceStatus;
}

const OWED: readonly (MilestoneStatus | InvoiceStatus)[] = [
  "pending",
  "invoiced",
  "issued",
  "partially_paid",
];

/**
 * Whether its day is over in India and money is still owed on it.
 *
 * @example
 * isPaymentLate({ dueDate: "2027-01-15", status: "invoiced" }, new Date()); // from 16 January
 */
export const isPaymentLate = ({ dueDate, status }: Due, now: Date): boolean =>
  dueDate !== null && OWED.includes(status) && hasDayPassed(dueDate, now);

/**
 * What is left to pay; nothing once all of it, or more, has come. Null while nobody has said how much it is.
 *
 * @example
 * stillOwed(inr(12_50_000_00), inr(5_00_000_00)); // 7,50,000 rupees
 */
export const stillOwed = (amount: Money | null, paid: Money): Money | null =>
  amount && { ...amount, minor: Math.max(0, amount.minor - paid.minor) };
