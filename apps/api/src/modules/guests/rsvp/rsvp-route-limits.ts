import type { RateLimitOptions } from "../../../common/rate-limit/rate-limit.decorator.js";

/*
 * How much one network may ask of the guests' public routes (D-364). A hotel's or a phone company's guests share an
 * address, so these are generous where a request is cheap. All fail closed but closing a session's: nothing here runs
 * uncounted. Looking for a household counts against its link and the number as well (`RsvpLimits`).
 */

const MINUTE = 60_000;

const closed = (name: string, limit: number): RateLimitOptions => ({
  name: `rsvp.${name}`,
  limit,
  windowMs: MINUTE,
  failClosed: true,
});

export const RSVP_OPEN = closed("open", 60);
export const RSVP_START = closed("start", 30);
/** Each costs a bot check, and may leave a call for help. */
export const RSVP_FIND = closed("find", 20);
/** Typing a code, or saying that none came. Each code takes five tries of its own. */
export const RSVP_CODE = closed("code", 30);
export const RSVP_READS = closed("reads", 180);
export const RSVP_WRITES = closed("writes", 60);
/** Asking for the days as a file, and each opening of one. */
export const RSVP_FILES = closed("files", 60);
/** Leaving fails open, so a broken limiter never keeps a session alive. */
export const RSVP_LEAVE: RateLimitOptions = { ...closed("leave", 60), failClosed: false };
