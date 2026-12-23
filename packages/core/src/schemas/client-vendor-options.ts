import { z } from "zod";

import { isoDateTime, storableText, uuid } from "./common";
import { mediaGalleryItem, mediaVideoItem } from "./media";
import {
  VENDOR_OPTIONS_AT_ONCE,
  vendorDecision,
  vendorDecisionComment,
  vendorOptionFunction,
} from "./vendor-options";
import { vendorContact } from "./vendor-private";
import { vendorCategoryName } from "./vendors";

/*
 * The vendors AMPM offers a wedding, as its family reads them (CP-26, AC-08.1 to AC-08.4, D-330): the name, the
 * work and AMPM's words. Never a rating, a note, a rate, whether the vendor is free, or how many others there might
 * have been. Whom to ring is there only where AMPM decided so for that wedding (D-335).
 */

/**
 * Where a vendor stands for the family: still theirs to decide, chosen, booked by AMPM, turned down, or no longer
 * offered. How far AMPM is with it behind the scenes is the team's own.
 */
export const clientVendorStanding = z.enum(["open", "chosen", "booked", "declined", "withdrawn"]);
export type ClientVendorStanding = z.infer<typeof clientVendorStanding>;

const person = z.object({ id: uuid, name: z.string() }).strict();

/** One vendor a family was shown. */
const clientVendorPlain = z
  .object({
    id: uuid,
    vendor: z
      .object({
        id: uuid,
        name: z.string(),
        baseCity: z.string().nullable(),
        serviceArea: z.string().nullable(),
        description: z.string().nullable(),
        /** A 15-minute link to the first picture they may see of the vendor's work; null while there is none. */
        coverUrl: z.string().nullable(),
      })
      .strict(),
    category: vendorCategoryName,
    /** Null when it is for the whole wedding. */
    function: vendorOptionFunction.nullable(),
    /** What they would do for this wedding. */
    scopeText: z.string(),
    presentedAt: isoDateTime,
    standing: clientVendorStanding,
    /** The one AMPM would choose, of those offered for the same work. */
    isPick: z.boolean(),
    /** What the family last said; null while they have said nothing. */
    answer: z
      .object({
        decision: vendorDecision,
        comment: z.string().nullable(),
        decidedBy: person,
        decidedAt: isoDateTime,
        /** AMPM wrote it down for them, after a call or a message. */
        recordedByAmpm: z.boolean(),
      })
      .strict()
      .nullable(),
    /** Whether the reader may answer it now: they approve for this wedding, and it is still open. */
    canDecide: z.boolean(),
  })
  .strict();

/** The same once AMPM decided that this family may ring the vendor itself (Q4, D-335): never before it is chosen. */
const clientVendorWithContact = clientVendorPlain.extend({ contact: vendorContact });

/**
 * One vendor a family was shown. Whom to ring is absent unless AMPM shared it with them.
 *
 * @example
 * const contact = "contact" in option ? option.contact : null;
 */
export const clientVendorOption = z.union([clientVendorWithContact, clientVendorPlain]);
export type ClientVendorOption = z.infer<typeof clientVendorOption>;

/** Every vendor the family was shown, by what they do. */
export const clientVendorOptionList = z.object({ items: z.array(clientVendorOption) }).strict();
export type ClientVendorOptionList = z.infer<typeof clientVendorOptionList>;

/** The pictures and film of a vendor's work that a family may see, each behind a 15-minute link. */
export const clientVendorWork = z
  .object({ gallery: z.array(mediaGalleryItem), videos: z.array(mediaVideoItem) })
  .strict();
export type ClientVendorWork = z.infer<typeof clientVendorWork>;

/** One of the family answers (AC-08.4). */
export const vendorDecisionRequest = z
  .object({ decision: vendorDecision, comment: vendorDecisionComment })
  .strict();
export type VendorDecisionRequest = z.infer<typeof vendorDecisionRequest>;
export type VendorDecisionInput = z.input<typeof vendorDecisionRequest>;

/**
 * None of the vendors sent for a work suits the family (D-333). It names the ones they were looking at, so one that
 * was sent meanwhile is not turned down unseen, and says what is missing, for AMPM to look again.
 */
export const vendorNoneRequest = z
  .object({
    optionIds: z
      .array(uuid)
      .min(1)
      .max(VENDOR_OPTIONS_AT_ONCE)
      .refine((ids) => new Set(ids).size === ids.length, "Each vendor once"),
    comment: storableText().min(1, "Tell AMPM what is missing").max(2000),
  })
  .strict();
export type VendorNoneRequest = z.infer<typeof vendorNoneRequest>;
