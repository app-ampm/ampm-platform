import { z } from "zod";

import { isoDateTime, storableText, uuid } from "./common";
import { seenVersion } from "./wedding-day";

/*
 * What has to be settled before a wedding is closed (module F, phase 4 slice 6c, TW-45, D-427). The eight items are the
 * platform's own, since six of them stand for a question to the wedding's records. All of it is the team's own.
 */

/** The items, in their order on the page. */
export const closingKey = z.enum([
  "departures",
  "lost_and_found",
  "vendors_finished",
  "vendors_paid",
  "last_invoice",
  "final_account",
  "photos_delivered",
  "feedback_asked",
]);
export type ClosingKey = z.infer<typeof closingKey>;

const REASON_MAX = 1000;

export const closingExceptionStatus = z.enum(["asked", "allowed", "refused", "ended"]);
export type ClosingExceptionStatus = z.infer<typeof closingExceptionStatus>;

/**
 * Leave to close the wedding with an item still open (AC-15.6): whoever may tick it asks, a Super Admin answers. Unlike
 * one of a function's checks it has no time at which it ends.
 */
export const closingException = z
  .object({
    status: closingExceptionStatus,
    /** Why it can't be settled. */
    reason: z.string(),
    /** What happens with it instead. */
    cover: z.string(),
    askedBy: z.string().nullable(),
    askedAt: isoDateTime,
    answer: z.string().nullable(),
    answeredBy: z.string().nullable(),
    answeredAt: isoDateTime.nullable(),
  })
  .strict();
export type ClosingException = z.infer<typeof closingException>;

export const closingItem = z
  .object({
    key: closingKey,
    /** Somebody ticked it. It counts only while `open` is null too. */
    isTicked: z.boolean(),
    tickedBy: z.string().nullable(),
    tickedAt: isoDateTime.nullable(),
    /** What of the wedding's records is still open, in a sentence that names it; null once nothing is. */
    open: z.string().nullable(),
    exception: closingException.nullable(),
    version: z.number().int().positive(),
  })
  .strict();
export type ClosingItem = z.infer<typeof closingItem>;

export const closingList = z
  .object({
    /** Those the reader's role is about. */
    items: z.array(closingItem),
    /** How many of all of them are settled, whoever reads. */
    settled: z.number().int().nonnegative(),
    total: z.number().int().positive(),
    /** The day it was closed; null while it is not. */
    closedOn: z.iso.date().nullable(),
    /** Until which day the family reads: as it was closed, or if it were closed today. */
    readUntil: z.iso.date(),
  })
  .strict();
export type ClosingList = z.infer<typeof closingList>;

/** Which item of which wedding, as an address names them. */
export const closingItemParam = z.object({ projectId: uuid, key: closingKey });
export type ClosingItemParam = z.infer<typeof closingItemParam>;

/** Tick an item, or take the tick back. */
export const closingTickRequest = z
  .object({ isTicked: z.boolean(), version: seenVersion })
  .strict();
export type ClosingTickRequest = z.infer<typeof closingTickRequest>;

/** Ask a Super Admin to close the wedding without this item. */
export const closingAskRequest = z
  .object({
    reason: storableText().min(1, "Say why it can’t be settled").max(REASON_MAX),
    cover: storableText().min(1, "Say what happens with it instead").max(REASON_MAX),
    version: seenVersion,
  })
  .strict();
export type ClosingAskRequest = z.infer<typeof closingAskRequest>;

/** The Super Admin's answer, always with a reason. */
export const closingAnswerRequest = z
  .object({
    isAllowed: z.boolean(),
    answer: storableText().min(1, "Say why").max(REASON_MAX),
    version: seenVersion,
  })
  .strict();
export type ClosingAnswerRequest = z.infer<typeof closingAnswerRequest>;

/** How long a family reads its wedding after it closed, and what happens around that day (Q23, A-23, D-429). */
export const closingPolicy = z.object({
  readMonths: z.number().int().min(1).max(24).default(3),
  /** So many days before their last day they are told that it is near. */
  remindDays: z.number().int().min(1).max(28).default(14),
  /** For so many days a Super Admin lets them read it again. */
  againDays: z.number().int().min(7).max(90).default(30),
});
export type ClosingPolicy = z.infer<typeof closingPolicy>;
