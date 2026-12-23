import { z } from "zod";

/**
 * When a wedding's family is reminded of an invoice AMPM sent them (`finance.payment_reminders`, TW-82, D-325).
 * Nothing goes out for a milestone with no invoice, one that is settled, or one some of whose money was given back.
 *
 * @example
 * paymentRemindersPolicy.parse({}).remindDaysBefore; // 3
 */
export const paymentRemindersPolicy = z.object({
  /** How many days before it is due; 0 sends nothing before. */
  remindDaysBefore: z.number().int().min(0).max(30).default(3),
  /** Once it is late, how many days between one reminder and the next. */
  remindLateEveryDays: z.number().int().min(1).max(60).default(7),
  /** How many of those there are at most; 0 sends none once it is late. */
  remindLateTimes: z.number().int().min(0).max(10).default(3),
});
export type PaymentRemindersPolicy = z.infer<typeof paymentRemindersPolicy>;
