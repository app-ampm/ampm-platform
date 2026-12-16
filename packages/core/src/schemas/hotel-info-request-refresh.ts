import { z } from "zod";

import { uuid } from "./common.js";
import {
  hotelInfoRequestDetail,
  hotelInfoRequestIssuedLink,
  hotelInfoRequestLinkEmail,
} from "./hotel-info-request-views.js";

/*
 * Refresh and reminders (plan §4.2, §10.1 Slice 14; D-201): bulk refresh requests, one per hotel, and the
 * reminder email, sent by staff (TW-99 Remind) or by the daily job. A reminder never carries the link,
 * which the hotel may have forwarded: it gives the date the link was sent and asks the hotel to ask AMPM
 * for a new one if it was lost.
 */

/** The most hotels one bulk refresh takes: each answers its link once, so the sheet stays readable. */
export const HOTEL_INFO_REQUEST_BULK_MAX = 25;

/**
 * `POST /hotels-admin/info-requests/bulk`: a refresh request for each hotel, emailed (when asked and the
 * mode admits it) to the recipient of the hotel's latest request that had one: the address AMPM entered.
 *
 * @example
 * hotelInfoRequestBulkRefreshRequest.parse({ hotelIds: [a, b], emailIt: true });
 */
export const hotelInfoRequestBulkRefreshRequest = z
  .object({
    hotelIds: z
      .array(uuid)
      .min(1, { error: "Choose at least one hotel" })
      .max(HOTEL_INFO_REQUEST_BULK_MAX, {
        error: `Request updates from at most ${HOTEL_INFO_REQUEST_BULK_MAX} hotels at once`,
      })
      .refine((ids) => new Set(ids).size === ids.length, { error: "A hotel is listed twice" }),
    emailIt: z.boolean().default(false),
  })
  .strict();
export type HotelInfoRequestBulkRefreshRequest = z.output<
  typeof hotelInfoRequestBulkRefreshRequest
>;
export type HotelInfoRequestBulkRefreshRequestInput = z.input<
  typeof hotelInfoRequestBulkRefreshRequest
>;

/**
 * Why a hotel got no refresh request: it already holds a live one; it is not a live hotel (unknown or
 * deleted); or the request could not be created (the others still are).
 */
export const hotelInfoRequestBulkSkip = z.enum(["live_request", "unknown_hotel", "failed"]);
export type HotelInfoRequestBulkSkip = z.infer<typeof hotelInfoRequestBulkSkip>;

/** A hotel's refresh request, created: its reference, its link (shown once) and its email's outcome. */
const bulkCreated = z
  .object({
    hotelId: uuid,
    hotelName: z.string(),
    outcome: z.literal("created"),
    requestId: uuid,
    reference: z.string(),
    link: hotelInfoRequestIssuedLink,
    email: hotelInfoRequestLinkEmail,
    /** Whether the hotel had a recipient to carry over (else the link is copied by hand). */
    hasRecipient: z.boolean(),
  })
  .strict();

/** A hotel skipped, and why; `reference` names the live request that holds it. */
const bulkSkipped = z
  .object({
    hotelId: uuid,
    hotelName: z.string().nullable(),
    outcome: z.literal("skipped"),
    reason: hotelInfoRequestBulkSkip,
    reference: z.string().nullable(),
  })
  .strict();

/** One hotel's line in the bulk answer. */
export const hotelInfoRequestBulkItem = z.discriminatedUnion("outcome", [bulkCreated, bulkSkipped]);
export type HotelInfoRequestBulkItem = z.infer<typeof hotelInfoRequestBulkItem>;

/** The bulk answer: one line per hotel, in the order asked. */
export const hotelInfoRequestBulkRefreshResult = z
  .object({ items: z.array(hotelInfoRequestBulkItem) })
  .strict();
export type HotelInfoRequestBulkRefreshResult = z.infer<typeof hotelInfoRequestBulkRefreshResult>;

/**
 * What prompted a reminder (`reminder_sent` event detail): no code a week after the link was issued, the
 * link three days from expiry, or staff (TW-99 Remind).
 */
export const hotelInfoRequestReminderReason = z.enum(["no_code", "expiring_soon", "manual"]);
export type HotelInfoRequestReminderReason = z.infer<typeof hotelInfoRequestReminderReason>;

/** The least time between two reminders to one request, whoever sends them. */
export const HOTEL_INFO_REQUEST_REMINDER_GAP_HOURS = 24;

/**
 * The answer of `POST /hotels-admin/info-requests/:id/remind` (no body: the reminder goes to the
 * recipient AMPM entered, about the link that stands): the request in the caller's model, and what became of the email. */
export const hotelInfoRequestReminded = z
  .object({ request: hotelInfoRequestDetail, email: hotelInfoRequestLinkEmail })
  .strict();
export type HotelInfoRequestReminded = z.infer<typeof hotelInfoRequestReminded>;
