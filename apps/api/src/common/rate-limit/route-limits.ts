import type { RateLimitOptions } from "./rate-limit.decorator.js";

const MINUTE = 60_000;

/*
 * The limits several controllers share (D-149): one bucket each, so a caller's requests of one kind
 * count together wherever they land.
 */

/**
 * What a signed-in client or demo prospect reads: generous, since one screen makes several calls, and
 * failing open, so a broken limiter never stops anyone browsing.
 *
 * @example
 * \@RateLimit(CLIENT_READS) // on a client controller: every route there without a limit of its own
 * export class ProposalsClientController {}
 */
export const CLIENT_READS: RateLimitOptions = {
  name: "client.reads",
  limit: 300,
  perIpLimit: 1200,
  windowMs: MINUTE,
  failClosed: false,
};

/**
 * A client's everyday writes to their own records (a saved hotel and its note, an enquiry note, a
 * decision on a proposal, feedback): cheap rows with no notification fan-out, so they fail open too.
 */
export const CLIENT_WRITES: RateLimitOptions = {
  name: "client.writes",
  limit: 60,
  perIpLimit: 300,
  windowMs: MINUTE,
  failClosed: false,
};

/**
 * File uploads (gallery media, a signed contract, a signed agreement copy, a reference's consent, a hotel
 * spreadsheet import): each reads up to 25 MiB (the import 5 MiB, D-181), is checked and stored or
 * applied, so they share one bucket per member of staff and fail closed. A route that reads a file takes
 * it through @UploadRoute, with an upload slot (D-187).
 */
export const UPLOADS: RateLimitOptions = {
  name: "uploads",
  limit: 30,
  perIpLimit: 90,
  windowMs: MINUTE,
  failClosed: true,
};

/**
 * Issuing a hotel information request's link (D-188 §5): a create or a reissue can email it to an address
 * outside AMPM, on the free email plan, so a member of staff issues at most 30 links in ten minutes (a
 * sheet at a time; bulk requests have their own limit) and the routes fail closed.
 */
export const HOTEL_FORM_LINKS: RateLimitOptions = {
  name: "hotel_form.links",
  limit: 30,
  perIpLimit: 90,
  windowMs: 10 * MINUTE,
  failClosed: true,
};

/**
 * Bulk refresh requests (Slice 14, D-201): each call issues up to 25 links, and may email each, so a
 * member of staff makes at most 3 in ten minutes (75 links) and the route fails closed.
 */
export const HOTEL_FORM_BULK: RateLimitOptions = {
  name: "hotel_form.bulk",
  limit: 3,
  perIpLimit: 9,
  windowMs: 10 * MINUTE,
  failClosed: true,
};

/**
 * Reminders by hand (TW-99 Remind; Slice 14, D-201): each emails a hotel, and a request takes one a day
 * anyway, so a member of staff sends at most 30 in ten minutes and the route fails closed.
 */
export const HOTEL_FORM_REMINDERS: RateLimitOptions = {
  name: "hotel_form.reminders",
  limit: 30,
  perIpLimit: 90,
  windowMs: 10 * MINUTE,
  failClosed: true,
};

/**
 * The Super Admin's contributor tool (Slice 14c, D-201): searches, exports, corrections and masks, at most
 * 60 calls in ten minutes. Each reads or changes a person's details, so a broken limiter fails closed.
 */
export const HOTEL_INTAKE_CONTRIBUTORS: RateLimitOptions = {
  name: "hotel_intake.contributors",
  limit: 60,
  perIpLimit: 180,
  windowMs: 10 * MINUTE,
  failClosed: true,
};

/** What was kept long enough, looked at and decided on by a Super Admin (D-395). */
export const RETENTION: RateLimitOptions = {
  name: "retention",
  limit: 60,
  perIpLimit: 180,
  windowMs: 10 * MINUTE,
  failClosed: true,
};

/** The Developer page, which looks again every few seconds while something is being put live (D-437). */
export const DEVELOPER: RateLimitOptions = {
  name: "developer",
  limit: 400,
  perIpLimit: 800,
  windowMs: 10 * MINUTE,
  failClosed: false,
};

/** Its changes: a job for the server, or a provider's keys, which also try the authenticator code (D-436). */
export const DEVELOPER_CHANGE: RateLimitOptions = {
  name: "developer.change",
  limit: 30,
  perIpLimit: 60,
  windowMs: 10 * MINUTE,
  failClosed: true,
};

/** The same for what AMPM holds of a wedding's guests (D-394): found, handed over and erased. */
export const GUEST_DATA: RateLimitOptions = {
  name: "guests.data",
  limit: 60,
  perIpLimit: 180,
  windowMs: 10 * MINUTE,
  failClosed: true,
};

/**
 * The duplicate hints of the Invite a new hotel sheet (D-188 §3): asked as staff type, after a pause, and
 * each reads the whole catalogue, so a member of staff asks at most 60 times a minute. A read, so it fails
 * open: a broken limiter never hides the hints.
 */
export const HOTEL_DUPLICATE_HINTS: RateLimitOptions = {
  name: "hotel_form.hints",
  limit: 60,
  perIpLimit: 180,
  windowMs: MINUTE,
  failClosed: false,
};
