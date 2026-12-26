import { z } from "zod";

import { isoDateTime, money, optionalText, uuid } from "./common";

/*
 * What a wedding came to in the end (module G, TW-84, D-426): what AMPM invoiced, what arrived, what it cost and what is
 * left. RESTRICTED-FINANCE as a whole: a family's own part is its closing statement, a PDF made from what it reads itself.
 */

/** Where the account stands (permission-matrix §7). */
export const finalAccountStatus = z.enum(["draft", "reconciled", "approved"]);
export type FinalAccountStatus = z.infer<typeof finalAccountStatus>;

/** What was spent, by whom the budget's line is bought from. */
const costs = { hotelCost: money, vendorCost: money, otherCost: money } as const;

/** What it comes to now, all of it added up from what is there. */
export const finalFigures = z
  .object({
    /** What the family approved of its budget. */
    agreed: money,
    /** Every invoice the family has. */
    billed: money,
    /** What arrived, less what was given back. */
    paid: money,
    /** What of those invoices is still to come. */
    owed: money,
    ...costs,
    cost: money,
    /** Billed less cost; below zero is a loss. */
    margin: money,
    /** The same as a part of what was billed; null while that is nothing. */
    marginPercent: z.number().nullable(),
  })
  .strict();
export type FinalFigures = z.infer<typeof finalFigures>;

/** What the account said as it was prepared. */
export const keptFigures = z.object({ billed: money, paid: money, ...costs }).strict();
export type KeptFigures = z.infer<typeof keptFigures>;

/** A supplier's bill, as far as the account is about it. */
export const accountBill = z
  .object({
    id: uuid,
    supplier: z.string(),
    number: z.string(),
    amount: money,
    /** What of it AMPM still has to pay. */
    rest: money,
  })
  .strict();
export type AccountBill = z.infer<typeof accountBill>;

/** What has to be there before the account can be prepared: without it a figure would be wrong. */
export const missingOfAccount = z
  .object({
    /** Milestones the family has no invoice for, and that AMPM did not let go. */
    milestones: z.array(z.object({ id: uuid, name: z.string() }).strict()),
    /** Bills on no line of the budget, so nothing of them is in the cost. */
    bills: z.array(accountBill),
  })
  .strict();
export type MissingOfAccount = z.infer<typeof missingOfAccount>;

const said = z.object({ by: z.object({ id: uuid, name: z.string() }).strict(), at: isoDateTime });

export const finalAccount = z
  .object({
    status: finalAccountStatus,
    now: finalFigures,
    /** Null while it is a draft. */
    kept: keptFigures.nullable(),
    /** It says something else now than when it was prepared: it has to be prepared again. */
    hasMoved: z.boolean(),
    missing: missingOfAccount,
    /** Bills AMPM still has to pay something of. */
    unpaid: z.array(accountBill),
    prepared: said.strict().nullable(),
    approved: said.strict().nullable(),
    /** Who sent it back, and why; gone once it is prepared again. */
    returned: said.extend({ reason: z.string() }).strict().nullable(),
    /** Whoever prepared it doesn't approve it (configuration `finance.final_account`). */
    needsSecondPerson: z.boolean(),
    /** 0 while nobody has prepared it yet. */
    version: z.number().int().nonnegative(),
  })
  .strict();
export type FinalAccount = z.infer<typeof finalAccount>;

export const FINAL_ACCOUNT_REASON_MAX = 300;

/** Prepare it, approve it, or send it back with a word on why. */
export const finalAccountMoveRequest = z
  .object({
    status: finalAccountStatus,
    version: z.number().int().nonnegative(),
    reason: optionalText(FINAL_ACCOUNT_REASON_MAX).default(null),
  })
  .strict()
  .refine(({ status, reason }) => status !== "draft" || reason !== null, {
    message: "Say why it goes back",
    path: ["reason"],
  });
export type FinalAccountMoveRequest = z.infer<typeof finalAccountMoveRequest>;

/** Whether a family's closing statement is there; nothing else is said to them of the account. */
export const closingStatementStanding = z.object({ isReady: z.boolean() }).strict();
export type ClosingStatementStanding = z.infer<typeof closingStatementStanding>;

/** Who approves it (D-426). */
export const finalAccountPolicy = z.object({
  /** Somebody else than whoever prepared it. */
  secondPerson: z.boolean().default(true),
});
export type FinalAccountPolicy = z.infer<typeof finalAccountPolicy>;
