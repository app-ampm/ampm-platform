import { z } from "zod";

import { isoDateTime, money, uuid } from "./common";

/*
 * What is late on a wedding (TW-01, TW-32, AC-29.4, D-340): tasks nobody finished in time, payments the family has
 * not made, work with its day near and no vendor signed for it, and checks nobody finished before a function (D-401).
 * Each part is null when nothing of it is late, and when the reader may not know, which are not told apart.
 */

const day = z.iso.date();
const some = z.number().int().positive();

export const lateTasks = z
  .object({ count: some, oldest: z.object({ id: uuid, title: z.string(), dueDate: day }).strict() })
  .strict();
export type LateTasks = z.infer<typeof lateTasks>;

export const latePayments = z
  .object({
    count: some,
    /** What is still to come in on all of them; nothing for one whose amount nobody has said yet. */
    owed: money,
    oldest: z
      .object({
        id: uuid,
        name: z.string(),
        dueDate: day,
        /** The family says it is paid, and Finance has still to find the money. */
        saysPaid: z.boolean(),
      })
      .strict(),
  })
  .strict();
export type LatePayments = z.infer<typeof latePayments>;

/** Work of a wedding that nobody has signed for, with its day near. */
export const unconfirmedWork = z
  .object({
    category: z.string(),
    /** What it is for; null for the whole wedding. */
    function: z.string().nullable(),
    /** The vendor the family chose and whose contract isn't signed; null while nobody is chosen. */
    vendor: z.object({ optionId: uuid, name: z.string() }).strict().nullable(),
    day,
  })
  .strict();
export type UnconfirmedWork = z.infer<typeof unconfirmedWork>;

export const lateChecks = z
  .object({
    count: some,
    oldest: z.object({ title: z.string(), function: z.string(), dueAt: isoDateTime }).strict(),
  })
  .strict();
export type LateChecks = z.infer<typeof lateChecks>;

export const weddingLate = z
  .object({
    tasks: lateTasks.nullable(),
    payments: latePayments.nullable(),
    vendors: z.array(unconfirmedWork).min(1).nullable(),
    /** Not there while the wedding day is switched off: a phone app of before it refuses what it does not know. */
    checks: lateChecks.nullable().optional(),
  })
  .strict();
export type WeddingLate = z.infer<typeof weddingLate>;

export const lateWedding = weddingLate
  .extend({
    wedding: z.object({ id: uuid, name: z.string(), dateFrom: day, dateTo: day }).strict(),
  })
  .strict();
export type LateWedding = z.infer<typeof lateWedding>;

/** Every wedding the reader reaches that has something late, the soonest first. */
export const lateWeddingList = z.object({ items: z.array(lateWedding) }).strict();
export type LateWeddingList = z.infer<typeof lateWeddingList>;

/** How long before its day a vendor should have signed (`vendors.confirmation`). */
export const vendorConfirmationPolicy = z.object({
  /** From this many days before, work nobody has signed for shows as late. AMPM has still to confirm the figure. */
  daysBefore: z.number().int().min(1).max(365).default(30),
});
export type VendorConfirmationPolicy = z.infer<typeof vendorConfirmationPolicy>;
