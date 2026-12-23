import { z } from "zod";

import { MAX_BUDGET_AMOUNT } from "./budget";
import { isoDateTime, money, storableText, uuid } from "./common";

/*
 * What AMPM has really spent on a line of a wedding's budget (phase 2 slice 3c, D-324): each cost as it came in.
 * RESTRICTED-FINANCE throughout; none of it is ever part of an answer to a client.
 */

/** The most costs one line holds: they are read whole, since their sum is of all of them. */
export const MAX_COST_ENTRIES = 200;

export const costEntry = z.object({
  id: uuid,
  description: z.string(),
  amount: money,
  /** The day the cost was run up. */
  incurredAt: z.iso.date(),
  /** Who wrote it down; null for an account that is gone. */
  by: z.string().nullable(),
  /** The supplier's invoice it came from, which it follows; null for one written down here. */
  invoiceNumber: z.string().nullable(),
  updatedAt: isoDateTime,
});
export type CostEntry = z.infer<typeof costEntry>;

/** A line's costs, the newest first, and what they come to. */
export const costEntryList = z.object({ items: z.array(costEntry), total: money });
export type CostEntryList = z.infer<typeof costEntryList>;

const entryFields = {
  description: storableText().min(1, "Say what it was for").max(1000),
  amount: money.refine(
    ({ minor }) => minor > 0 && minor <= MAX_BUDGET_AMOUNT,
    "Enter an amount above zero",
  ),
  incurredAt: z.iso.date("Enter the day"),
};

export const costEntryCreateRequest = z.object(entryFields).strict();
export type CostEntryCreateRequest = z.infer<typeof costEntryCreateRequest>;

/** Put an entry right. Only the fields sent change. */
export const costEntryUpdateRequest = z
  .object(entryFields)
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type CostEntryUpdateRequest = z.infer<typeof costEntryUpdateRequest>;
