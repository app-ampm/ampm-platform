import {
  HOTEL_INFO_REQUEST_EXPIRING_SOON_DAYS,
  HOTEL_INFO_REQUEST_LIVE_STATUSES,
  HOTEL_INFO_REQUEST_NO_CODE_DAYS,
  type HotelInfoRequestChase,
} from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";

const DAY_MS = 86_400_000;
const LIVE = [...HOTEL_INFO_REQUEST_LIVE_STATUSES];

/** `now` shifted by whole days (negative shifts into the past). */
const shiftDays = (now: Date, days: number): Date => new Date(now.getTime() + days * DAY_MS);

/**
 * The inbox's chase filter as a Prisma where-clause (TW-99; plan §4.9): where a request stands in the
 * chase for a submission. Three map to a status; the others are read off the link's dates and events,
 * against `now`:
 * - `no_code`: an open request whose link was issued over a week ago with no code ever requested;
 * - `expiring_soon`: a live request whose link expires within three days;
 * - `expired`: a live request whose link has passed its expiry (expiry is never a status).
 */
export function chaseWhere(
  chase: HotelInfoRequestChase,
  now: Date,
): Prisma.HotelInfoRequestWhereInput {
  switch (chase) {
    case "in_progress":
      return { status: "in_review" };
    case "submitted":
      return { status: "submitted" };
    case "changes_requested":
      return { status: "changes_requested" };
    case "no_code":
      return {
        status: "open",
        linkIssuedAt: { lte: shiftDays(now, -HOTEL_INFO_REQUEST_NO_CODE_DAYS) },
        events: { none: { eventType: "code_requested" } },
      };
    case "expiring_soon":
      return {
        status: { in: LIVE },
        expiresAt: { gt: now, lte: shiftDays(now, HOTEL_INFO_REQUEST_EXPIRING_SOON_DAYS) },
      };
    case "expired":
      return { status: { in: LIVE }, expiresAt: { lte: now } };
  }
}
