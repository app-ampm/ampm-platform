import { z } from "zod";

import { MAX_BUDGET_AMOUNT } from "./budget";
import { cursorQuery, isoDateTime, money, optionalText, page, uuid } from "./common";
import { vendorOptionFunction } from "./vendor-options";
import { vendorCategoryName } from "./vendors";

/*
 * What vendors ask AMPM for their work on a wedding (module H, TW-62, D-332). RESTRICTED-FINANCE as a whole: the
 * family reads the price AMPM offers them, in `vendor-proposals.ts`, and never one of these.
 */

const person = z.object({ id: uuid, name: z.string() }).strict();

/** Whether a quote can still be counted on: the vendor's latest, one past its last day, or an earlier one. */
export const vendorQuoteStanding = z.enum(["current", "ended", "replaced"]);
export type VendorQuoteStanding = z.infer<typeof vendorQuoteStanding>;

/** One quote of one vendor for one kind of work. */
export const vendorQuote = z
  .object({
    id: uuid,
    /** The vendor on the wedding it is for. */
    optionId: uuid,
    /** The vendor's first quote for this work is 1. */
    versionNumber: z.number().int().positive(),
    amount: money,
    receivedOn: z.iso.date(),
    /** The last day it is good for; null when they gave none. */
    validUntil: z.iso.date().nullable(),
    standing: vendorQuoteStanding,
    internalNotes: z.string().nullable(),
    /** What they sent, opened through a link of its own. */
    hasFile: z.boolean(),
    /** The family was shown a price built on it, so it stays as it was written down. */
    isUsed: z.boolean(),
    addedBy: person,
    updatedAt: isoDateTime,
  })
  .strict();
export type VendorQuote = z.infer<typeof vendorQuote>;

/** Every quote of a wedding's vendors, each vendor's latest first. */
export const vendorQuoteList = z.object({ items: z.array(vendorQuote) }).strict();
export type VendorQuoteList = z.infer<typeof vendorQuoteList>;

/** What a vendor or a proposal may cost: what the numeric(14,2) columns hold. */
export const vendorAmount = money.refine(
  ({ minor }) => minor >= 0 && minor <= MAX_BUDGET_AMOUNT,
  "Enter an amount of zero or more",
);

const quoteFields = {
  amount: vendorAmount,
  receivedOn: z.iso.date(),
  validUntil: z.iso.date().nullable(),
  internalNotes: optionalText(10_000),
};

/** Why the days of a quote cannot be kept as they are. */
export const QUOTE_DAYS_REFUSAL = "It can’t end before the day it came";

const daysInOrder = ({
  receivedOn,
  validUntil,
}: {
  readonly receivedOn?: string | undefined;
  readonly validUntil?: string | null | undefined;
}): boolean => !receivedOn || !validUntil || validUntil >= receivedOn;

/** Write down what a vendor asked for. It becomes their latest for this work. */
export const vendorQuoteCreateRequest = z
  .object({
    optionId: uuid,
    ...quoteFields,
    validUntil: quoteFields.validUntil.default(null),
    internalNotes: quoteFields.internalNotes.default(null),
  })
  .strict()
  .refine(daysInOrder, { message: QUOTE_DAYS_REFUSAL, path: ["validUntil"] });
export type VendorQuoteCreateRequest = z.infer<typeof vendorQuoteCreateRequest>;
export type VendorQuoteCreateInput = z.input<typeof vendorQuoteCreateRequest>;

/** Put a quote right. Only the fields sent change. */
export const vendorQuoteUpdateRequest = z
  .object(quoteFields)
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change")
  .refine(daysInOrder, { message: QUOTE_DAYS_REFUSAL, path: ["validUntil"] });
export type VendorQuoteUpdateRequest = z.infer<typeof vendorQuoteUpdateRequest>;

/** One of a vendor's quotes on the vendor's own page, across AMPM's weddings (TW-61). */
export const vendorWeddingQuote = z
  .object({
    id: uuid,
    optionId: uuid,
    wedding: person,
    category: vendorCategoryName,
    function: vendorOptionFunction.nullable(),
    versionNumber: z.number().int().positive(),
    amount: money,
    receivedOn: z.iso.date(),
  })
  .strict();
export type VendorWeddingQuote = z.infer<typeof vendorWeddingQuote>;

/** Every version of them, the newest first, on the weddings their reader reaches. */
export const vendorWeddingQuotePage = page(vendorWeddingQuote);
export type VendorWeddingQuotePage = z.infer<typeof vendorWeddingQuotePage>;

export const vendorWeddingQuoteQuery = cursorQuery.extend({ cursor: uuid.optional() });
export type VendorWeddingQuoteQuery = z.infer<typeof vendorWeddingQuoteQuery>;
