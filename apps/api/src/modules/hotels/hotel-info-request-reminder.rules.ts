import {
  errors,
  HOTEL_INFO_REQUEST_EXPIRING_SOON_DAYS,
  HOTEL_INFO_REQUEST_NO_CODE_DAYS,
  HOTEL_INFO_REQUEST_REMINDER_GAP_HOURS,
  type AppError,
  type HotelInfoRequestReminderReason,
  type HotelInfoRequestStatus,
} from "@ampm/core";

import { HOTEL_FORM_REMINDABLE_STATUSES } from "./hotel-form-email-gate.js";

/*
 * When a request may be reminded, and why (Slice 14, D-201; plan §10.1). A reminder goes to the recipient
 * AMPM entered, while the hotel still has the form to fill in and its link has not expired, at most once a
 * day whoever sends it. The daily job sends one when no code was asked for a week after the link was
 * issued (once per link) and when the link is three days from expiry (once per expiry date, so an
 * extension earns another).
 */

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** What the rules read of a request. */
export interface RemindableRequest {
  readonly status: HotelInfoRequestStatus;
  readonly recipientEmail: string | null;
  readonly expiresAt: Date;
  readonly linkIssuedAt: Date;
  readonly tokenGeneration: number;
}

/** A reminder already sent: when, and its event's detail (reason, generation, expiry). */
export interface SentReminder {
  readonly occurredAt: Date;
  readonly detail: unknown;
}

const NOT_REMINDABLE = "Only a request the hotel is still filling in can be reminded";
const EXPIRED = "This request's link has expired: extend it before sending a reminder";
const NO_RECIPIENT = "Add the recipient's email before sending a reminder";

/**
 * Why staff may not remind this request now, or null: the hotel must still have the form to fill in, the
 * link must stand, and there must be an address AMPM entered.
 *
 * @example
 * const refusal = remindRefusal(row, new Date()); if (refusal) throw refusal;
 */
export function remindRefusal(request: RemindableRequest, now: Date): AppError | null {
  if (!HOTEL_FORM_REMINDABLE_STATUSES.has(request.status)) return errors.conflict(NOT_REMINDABLE);
  if (request.expiresAt.getTime() <= now.getTime()) return errors.conflict(EXPIRED);
  if (request.recipientEmail === null) {
    return errors.validation([{ path: "recipientEmail", message: NO_RECIPIENT }], NO_RECIPIENT);
  }
  return null;
}

/** When the next reminder may go, given the latest sent; null when one may go now. */
export function nextReminderAt(sent: readonly SentReminder[], now: Date): Date | null {
  const latest = Math.max(...sent.map((reminder) => reminder.occurredAt.getTime()));
  if (!Number.isFinite(latest)) return null;
  const next = latest + HOTEL_INFO_REQUEST_REMINDER_GAP_HOURS * HOUR_MS;
  return next > now.getTime() ? new Date(next) : null;
}

/** A field of a sent reminder's event detail (a JSON object), or undefined. */
function detailField(reminder: SentReminder, key: string): unknown {
  const { detail } = reminder;
  if (typeof detail !== "object" || detail === null) return undefined;
  return Object.entries(detail).find(([field]) => field === key)?.[1];
}

/** Whether a reminder for this reason already went about the request as it stands. */
function alreadySent(
  request: RemindableRequest,
  sent: readonly SentReminder[],
  reason: HotelInfoRequestReminderReason,
): boolean {
  return sent.some((reminder) => {
    if (detailField(reminder, "reason") !== reason) return false;
    return reason === "no_code"
      ? detailField(reminder, "generation") === request.tokenGeneration
      : detailField(reminder, "expiresAt") === request.expiresAt.toISOString();
  });
}

/**
 * Why the daily job reminds this request now, or null: three days from expiry first, then no code a
 * week after the link was issued; each once, and never within a day of another reminder.
 *
 * @example
 * dueReminderReason(row, sentReminders, hasCode, now); // "expiring_soon" | "no_code" | null
 */
export function dueReminderReason(
  request: RemindableRequest,
  sent: readonly SentReminder[],
  hasCodeRequest: boolean,
  now: Date,
): HotelInfoRequestReminderReason | null {
  if (remindRefusal(request, now) !== null || nextReminderAt(sent, now) !== null) return null;
  const left = request.expiresAt.getTime() - now.getTime();
  if (left <= HOTEL_INFO_REQUEST_EXPIRING_SOON_DAYS * DAY_MS) {
    if (!alreadySent(request, sent, "expiring_soon")) return "expiring_soon";
  }
  const waited = now.getTime() - request.linkIssuedAt.getTime();
  const noCode =
    request.status === "open" &&
    !hasCodeRequest &&
    waited >= HOTEL_INFO_REQUEST_NO_CODE_DAYS * DAY_MS;
  return noCode && !alreadySent(request, sent, "no_code") ? "no_code" : null;
}

/** The `reminder_sent` event's detail: the reason, and the link and expiry it reminded of. */
export function reminderDetail(
  request: RemindableRequest,
  reason: HotelInfoRequestReminderReason,
): Readonly<Record<string, string | number>> {
  return {
    reason,
    generation: request.tokenGeneration,
    expiresAt: request.expiresAt.toISOString(),
  };
}
