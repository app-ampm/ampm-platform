import { z } from "zod";

import { cursorQuery, isoDateTime, page, uuid } from "./common.js";
import {
  hotelVerificationFieldGroup,
  hotelVerificationRecordedSource,
  hotelVerificationSource,
  hotelVerificationStatus,
  verificationView,
} from "./hotel-rates.js";

/*
 * What needs re-checking across hotels (TW-24, SPEC §8; W7 slice 7c-1, D-235), and the staff catalogue's
 * freshness filter (TW-21). A field group's state is its newest verification: the freshness sweep turns
 * every verification older than `hotel.verification_policy.maxAgeDays` stale, superseded ones included,
 * so an older stale row never outweighs a newer verified one.
 */

/**
 * The staff catalogue's freshness filter (TW-21):
 * - `stale`: a live rate card the sweep marked stale (D-233; the dashboard card opens it);
 * - `current`: verified at least once, and no field group's newest verification stale;
 * - `any_stale`: some field group whose newest verification is stale;
 * - `never_verified`: no verification recorded at all.
 */
export const hotelStaffFreshness = z.enum(["stale", "current", "any_stale", "never_verified"]);
export type HotelStaffFreshness = z.infer<typeof hotelStaffFreshness>;

/** The queue's window when `hotel.verification_policy.dueSoonDays` is not set. */
export const DEFAULT_VERIFICATION_DUE_SOON_DAYS = 30;

/**
 * The queue (TW-24): each active hotel's newest verification per field group that is stale or due within
 * the due-soon window, soonest first; `all=true` lists every group's newest verification instead.
 */
export const verificationQueueQuery = cursorQuery.extend({
  cursor: uuid.optional(),
  destinationId: uuid.optional(),
  fieldGroup: hotelVerificationFieldGroup.optional(),
  all: z.literal("true").optional(),
});
export type VerificationQueueQuery = z.infer<typeof verificationQueueQuery>;

/** One queue row: the group's newest verification, with the hotel it is for. */
export const verificationQueueItem = z
  .object({
    id: uuid,
    hotelId: uuid,
    hotelName: z.string(),
    destinationId: uuid,
    destinationName: z.string(),
    fieldGroup: hotelVerificationFieldGroup,
    status: hotelVerificationStatus,
    verifiedAt: isoDateTime.nullable(),
    verifiedBy: uuid.nullable(),
    /** Who recorded it, by name; null for one the system or a hotel form recorded. */
    verifiedByName: z.string().nullable(),
    source: hotelVerificationRecordedSource.nullable(),
    nextDueAt: isoDateTime.nullable(),
  })
  .strict();
export type VerificationQueueItem = z.infer<typeof verificationQueueItem>;

export const verificationQueuePage = page(verificationQueueItem).extend({
  /** The window the default list used, so the screen can say "due within 30 days". */
  dueSoonDays: z.number().int().positive(),
});
export type VerificationQueuePage = z.infer<typeof verificationQueuePage>;

/**
 * Record a verification for several field groups of one hotel at once (TW-24's bulk action), all or
 * nothing: one source, date and note for every group, each row's next due date set by the server.
 *
 * @example
 * verificationBulkCreateRequest.parse({ fieldGroups: ["rooms", "venues"], source: "phone" });
 */
export const verificationBulkCreateRequest = z
  .object({
    fieldGroups: z
      .array(hotelVerificationFieldGroup)
      .min(1)
      .max(hotelVerificationFieldGroup.options.length)
      .refine((groups) => new Set(groups).size === groups.length, "Each field group once"),
    source: hotelVerificationSource,
    verifiedAt: isoDateTime.optional(),
    notes: z.string().trim().max(10_000).nullish(),
  })
  .strict();
export type VerificationBulkCreateRequest = z.infer<typeof verificationBulkCreateRequest>;

export const verificationBulkCreateResponse = z.object({ items: z.array(verificationView) });
export type VerificationBulkCreateResponse = z.infer<typeof verificationBulkCreateResponse>;
