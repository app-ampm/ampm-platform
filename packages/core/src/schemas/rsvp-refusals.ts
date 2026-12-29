import { z } from "zod";

import { AppError, type ErrorDetail } from "../errors";

/* What a guest's page is refused with (D-364), in words a guest can act on. */

export const RSVP_ERRORS = {
  /** 400 on `botToken`. */
  botCheck: "We couldn’t check that you’re a person. Try again.",
  /** 429: one number or one link was tried too often. */
  tooMany: "That’s been tried too many times. Try again later, or call the RSVP team.",
  /** 503: the limits cannot be counted, so nothing is done uncounted. */
  unavailable: "We can’t look for your invitation just now. Try again in a few minutes.",
  /** 400 on `code`: wrong, used, too old or tried too often; the one message for all of them. */
  wrongCode: "That code didn’t work or has expired. Check it, or ask for a new one.",
  /** 409: a household's link was sent to `find`, or a shared one to `start`. */
  otherKind: "Open your link again to go on.",
  /** 403: more people than the household may bring. */
  noRoom: "You can’t bring more people than your invitation says. Call the RSVP team.",
  /** 404: the household comes to nothing that has a day. */
  noDays: "There are no days to keep yet. Call the RSVP team.",
} as const;

/**
 * Why a guest's session was refused (a 401 on every session route): `no_session` (none, or one nobody knows),
 * `session_ended` (closed here, or on "That's not us"), `session_expired` (2 hours without a press, or 12 in all),
 * `not_confirmed` (they have not said the household is theirs), `link_closed` (the link was stopped, or its last day or
 * the wedding is over) and `household_gone` (AMPM took the household off the list). The first four go back to the
 * link's first page; the last two end at the page for a link that no longer works.
 */
export const rsvpSessionRefusal = z.enum([
  "no_session",
  "session_ended",
  "session_expired",
  "not_confirmed",
  "link_closed",
  "household_gone",
]);
export type RsvpSessionRefusal = z.infer<typeof rsvpSessionRefusal>;

export const RSVP_SESSION_REFUSAL_MESSAGES: Readonly<Record<RsvpSessionRefusal, string>> = {
  no_session: "Open your link again to go on.",
  session_ended: "Open your link again to go on.",
  session_expired: "It’s been a while. Open your link again to go on.",
  not_confirmed: "Say first whether this is your household.",
  link_closed: "This link has stopped working. Call the RSVP team for a new one.",
  household_gone: "This link has stopped working. Call the RSVP team for a new one.",
};

const REASON_PATH = "reason";

/**
 * The 401 a session route refuses with.
 *
 * @example
 * throw rsvpSessionError("session_expired");
 */
export function rsvpSessionError(reason: RsvpSessionRefusal): AppError {
  return new AppError("unauthenticated", RSVP_SESSION_REFUSAL_MESSAGES[reason], [
    { path: REASON_PATH, message: reason },
  ]);
}

/** What the page reads of an error: an `AppError`, as the api-client raises it, will do. */
interface RefusedCall {
  readonly code: string;
  readonly details?: readonly ErrorDetail[] | undefined;
}

/**
 * Why a session route refused, or null when the error is about something else.
 *
 * @example
 * if (rsvpSessionRefusalOf(error) === "session_expired") openAgain();
 */
export function rsvpSessionRefusalOf(error: RefusedCall): RsvpSessionRefusal | null {
  if (error.code !== "unauthenticated") return null;
  const detail = error.details?.find((entry) => entry.path === REASON_PATH);
  const reason = rsvpSessionRefusal.safeParse(detail?.message);
  return reason.success ? reason.data : null;
}
