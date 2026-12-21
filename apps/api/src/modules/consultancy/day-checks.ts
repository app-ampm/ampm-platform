import { errors, hasDayPassed } from "@ampm/core";

/*
 * The days a request and an offer may carry (D-264), counted by India's calendar whatever the server's
 * zone. The contract checks that a day is real and the days are in order; whether it has passed depends
 * on when it is asked, so it is a business rule here and the forms say it before anything is sent.
 */

/**
 * A stay to ask a hotel for has not begun yet: its first day is today or later, from a client, a demo
 * prospect or staff, sent or kept a draft. `path` names the field in the caller's own request.
 *
 *   assertStayAhead(request.dateFrom, "dateFrom");
 */
export function assertStayAhead(dateFrom: string, path: string): void {
  if (!hasDayPassed(dateFrom, new Date())) return;
  throw errors.validation([{ path, message: "The first day of the stay has already passed" }]);
}

/** An offer being written is good for today or later; none is fine, and so is one left as it was. */
export function assertValidUntilAhead(validUntil: string | null | undefined): void {
  if (!validUntil || !hasDayPassed(validUntil, new Date())) return;
  throw errors.validation([
    { path: "validUntil", message: "The day this offer is valid until has already passed" },
  ]);
}

/**
 * An offer about to reach the client still stands: a draft can wait past its last day, and a revision
 * starts with the last day of the version before it, which may be why the client asked for it.
 */
export function assertOfferStands(validUntil: Date | null): void {
  if (!validUntil || !hasDayPassed(validUntil.toISOString().slice(0, 10), new Date())) return;
  throw errors.conflict(
    "This offer's valid-until day has passed. Edit the draft and give a later day, or none.",
  );
}
