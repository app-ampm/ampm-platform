/**
 * Typed errors and the one response envelope (api.md). The API maps every failure to
 * `{ error: { code, message, details? } }` with the status below; clients map the same codes back to
 * typed errors. Denial is silent about existence: a record the principal may not see is `not_found`.
 */
export const ERROR_CODES = {
  validation_failed: 400,
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  /** The request body is over the API's limit (the body parser refuses it before any handler). */
  payload_too_large: 413,
  /** The request body's media type or charset is not one the API reads. */
  unsupported_media_type: 415,
  /** The app is older than the API can serve, or than the answer it got (D-462): it has to be updated. */
  app_outdated: 426,
  rate_limited: 429,
  internal: 500,
  unavailable: 503,
  /** Client side only: the request never reached the API. */
  network_error: 0,
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;

export interface ErrorDetail {
  /** Dotted path of the offending field, when there is one. */
  readonly path?: string | undefined;
  readonly message: string;
}

export interface ApiFailure {
  readonly error: {
    readonly code: ErrorCode;
    readonly message: string;
    readonly details?: readonly ErrorDetail[] | undefined;
  };
}

export interface ApiSuccess<T> {
  readonly data: T;
}

export type ApiEnvelope<T> = ApiSuccess<T> | ApiFailure;

export function isApiFailure(value: unknown): value is ApiFailure {
  return (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof (value as ApiFailure).error === "object"
  );
}

/**
 * The longest wait a refusal names, in seconds: a day, the longest window any limit counts (D-189 §3). A
 * longer figure, from a fault or from a proxy's header, is cut to it, so a page never counts down longer.
 */
export const MAX_RETRY_AFTER_SECONDS = 86_400;

/**
 * Whole seconds from 0, a fraction rounded up and at most a day; anything else (negative, NaN, infinite)
 * is none.
 */
function wholeSeconds(seconds: number | undefined): number | undefined {
  return seconds !== undefined && Number.isFinite(seconds) && seconds >= 0
    ? Math.min(Math.ceil(seconds), MAX_RETRY_AFTER_SECONDS)
    : undefined;
}

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details: readonly ErrorDetail[] | undefined;
  /**
   * How long to wait before trying again, in whole seconds and at most {@link MAX_RETRY_AFTER_SECONDS},
   * when the answer said (D-189 §3): the API answers it as a `Retry-After` header, never in the envelope,
   * and the api-client reads that header back into this field, so a page can count down.
   */
  readonly retryAfterSeconds: number | undefined;

  constructor(
    code: ErrorCode,
    message: string,
    details?: readonly ErrorDetail[],
    status?: number,
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    // The code decides the status; a framework exception with another 4xx status may keep it.
    this.status = status ?? ERROR_CODES[code];
    this.details = details;
    this.retryAfterSeconds = wholeSeconds(retryAfterSeconds);
  }

  toEnvelope(): ApiFailure {
    return {
      error: {
        code: this.code,
        message: this.message,
        ...(this.details ? { details: this.details } : {}),
      },
    };
  }
}

export const errors = {
  validation: (details: readonly ErrorDetail[], message = "Validation failed") =>
    new AppError("validation_failed", message, details),
  unauthenticated: (message = "Sign in to continue") => new AppError("unauthenticated", message),
  forbidden: (message = "You cannot do that") => new AppError("forbidden", message),
  /** The same answer for a missing record and a record the principal may not see. */
  notFound: (message = "Not found") => new AppError("not_found", message),
  conflict: (message: string) => new AppError("conflict", message),
  payloadTooLarge: (message = "Request body too large") =>
    new AppError("payload_too_large", message),
  unsupportedMediaType: (message = "Unsupported media type") =>
    new AppError("unsupported_media_type", message),
  appOutdated: (
    message = "This needs the newest AMPM. Update the app, or reload the page, then try again.",
  ) => new AppError("app_outdated", message),
  /** A 429; with `retryAfterSeconds`, the API also answers `Retry-After` (D-189 §3). */
  rateLimited: (message = "Too many requests", retryAfterSeconds?: number) =>
    new AppError("rate_limited", message, undefined, undefined, retryAfterSeconds),
  internal: (message = "Something went wrong") => new AppError("internal", message),
  /** A 503; with `retryAfterSeconds`, the API also answers `Retry-After`. */
  unavailable: (message = "Service unavailable", retryAfterSeconds?: number) =>
    new AppError("unavailable", message, undefined, undefined, retryAfterSeconds),
  network: (message = "No signal. Try again when you’re back online.") =>
    new AppError("network_error", message),
} as const;

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError;
}

/** What a failure says when its answer had no envelope to read: the client words it, since nobody else did. */
export const UNWORDED_FAILURE = "Something went wrong on our side. Try again in a minute.";

/** Words that say only that it went wrong, or that there is nothing: never what it was that did. */
const SAYS_NOTHING: ReadonlySet<string> = new Set([
  UNWORDED_FAILURE,
  errors.internal().message,
  errors.unavailable().message,
  errors.notFound().message,
  errors.validation([]).message,
]);

/**
 * What to tell somebody whose change failed: the API's own sentence where it says why ("Somebody else changed it"),
 * otherwise the page's, which names what was not done.
 *
 * @example
 * toast.show({ title: failureWords(error, "We couldn’t save the note. Try again."), tone: "danger" });
 */
export function failureWords(error: unknown, otherwise: string): string {
  const isTelling = isAppError(error) && error.code !== "internal" && error.message !== "";
  return isTelling && !SAYS_NOTHING.has(error.message) ? error.message : otherwise;
}
