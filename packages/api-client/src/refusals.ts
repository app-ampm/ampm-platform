import { isAppError, type AppError, type ErrorCode } from "@ampm/core";

/** What AMPM answers to something it won't have, however often it is sent. Any other failure may be over the next time. */
const REFUSALS: readonly ErrorCode[] = [
  "validation_failed",
  "forbidden",
  "conflict",
  "payload_too_large",
  "unsupported_media_type",
];

/**
 * Whether AMPM, or something on the way to it, won't have what was sent, so that sending it again is of no use.
 *
 * @example
 * if (isRefusal(error)) return leave(change, error.message);
 */
export const isRefusal = (error: unknown): error is AppError =>
  isAppError(error) && REFUSALS.includes(error.code) && error.status !== 429;
