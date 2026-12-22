import { errors } from "@ampm/core";
import { z } from "zod";

import { addDays } from "./hotel-info-request-link.js";

/*
 * Extending a hotel information request's link (D-188 §3 and §4): a link lives `linkValidityDays` from
 * creation and may be extended up to `maxExtensionDays` past that first expiry, never further. Expiry is
 * worked out from `expires_at`, never a status, so an expired request is extended back to life within the
 * limit. Reissuing a link keeps its expiry.
 */

/** The `from` an `expiry_extended` event records: the expiry before that extension. */
const extendedFrom = z.object({ from: z.iso.datetime() });

/**
 * The first expiry: the `from` of the request's earliest extension, else its current expiry (it has not
 * been extended). A detail without a readable time is not trusted, so the current expiry stands.
 *
 * @example
 * firstExpiryOf(null, request.expiresAt); // request.expiresAt
 */
export function firstExpiryOf(earliestExtension: unknown, current: Date): Date {
  const parsed = extendedFrom.safeParse(earliestExtension);
  return parsed.success ? new Date(parsed.data.from) : current;
}

/**
 * The latest expiry an extension may set.
 *
 * @example
 * extensionLimit(firstExpiry, policy.maxExtensionDays);
 */
export function extensionLimit(firstExpiry: Date, maxExtensionDays: number): Date {
  return addDays(firstExpiry, maxExtensionDays);
}

/** The two moves that hand a form back to the hotel to change. */
export type HandBackMove = "requestChanges" | "reopen";

/** What the link of a form handed back is weighed by: its expiry, the latest it may have, its usual days. */
export interface HandBackWindow {
  readonly move: HandBackMove;
  readonly current: Date;
  readonly limit: Date;
  readonly linkValidityDays: number;
  readonly now: Date;
}

/**
 * Why a form can't be handed back once its link is past every extension, and what to do instead. A form
 * still being read is live, and a hotel has one live form at a time, so that one is finished first.
 */
export const LINK_ENDED_FOR_GOOD: Readonly<Record<HandBackMove, string>> = {
  requestChanges:
    "This form's link ended too long ago to ask for changes. Add its answers to our hotels or turn it down, then send the hotel a new form.",
  reopen:
    "This form's link ended too long ago to open it again. Send the hotel a new form instead.",
};

/**
 * The expiry a request takes when its form is handed back, so the hotel can use the link it already has
 * (D-279 for a reopened form, D-280 for one sent back for changes): a link's usual days from now, never
 * past the limit nor earlier than it had; null when it keeps its own. 409 when even the limit has passed,
 * since the hotel would be asked for changes on a link that is dead.
 *
 * @example
 * handedBackExpiry({ move: "reopen", current, limit, linkValidityDays: 30, now }); // now + 30 days
 */
export function handedBackExpiry(window: HandBackWindow): Date | null {
  const { move, current, limit, linkValidityDays, now } = window;
  const usual = addDays(now, linkValidityDays);
  const next = usual < limit ? usual : limit;
  if (current > now && next <= current) return null;
  if (next <= now) throw errors.conflict(LINK_ENDED_FOR_GOOD[move]);
  return next;
}

/** What an update asks of the expiry. */
export interface ExpiryChange {
  readonly extendDays?: number | undefined;
  readonly expiresAt?: string | undefined;
}

/** The request's current expiry, the latest an extension may set, and now. */
export interface ExpiryWindow {
  readonly current: Date;
  readonly limit: Date;
  readonly now: Date;
}

/**
 * The expiry an update sets, or null when it extends nothing. Days are added to the later of now and the
 * current expiry, so extending an expired link reopens it for that many days; a new expiry must be later
 * than both. Past the limit, or not later, is a 400 naming the field.
 *
 * @example
 * nextExpiry({ extendDays: 14 }, { current, limit, now }); // current + 14 days
 */
export function nextExpiry(change: ExpiryChange, window: ExpiryWindow): Date | null {
  const { current, limit, now } = window;
  let next: Date;
  let path: "extendDays" | "expiresAt";
  if (change.extendDays !== undefined) {
    next = addDays(current > now ? current : now, change.extendDays);
    path = "extendDays";
  } else if (change.expiresAt !== undefined) {
    next = new Date(change.expiresAt);
    path = "expiresAt";
  } else {
    return null;
  }
  if (next <= current || next <= now) {
    const message = "The new expiry must be later than the current one, and in the future";
    throw errors.validation([{ path, message }], message);
  }
  if (next > limit) {
    const message = `This link can be extended to ${limit.toISOString()} at the latest`;
    throw errors.validation([{ path, message }], message);
  }
  return next;
}
