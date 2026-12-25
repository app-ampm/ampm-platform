import { isUnwordedFailure } from "@ampm/api-client";
import { errors, isAppError, type AppError } from "@ampm/core";

/*
 * What a public page does when one of its calls is refused, apart from what is about its link or session. The API
 * words its refusals for the person, so the page shows those words as they come; only a failure with nothing to say (a
 * lost connection, a crash, a limiter's bare "Too many requests", a proxy's own page) is worded by the page.
 */

export type CallRefusal =
  /** Wait, then try again: a 429 or a 503 that said how long (Retry-After). */
  | { readonly kind: "wait"; readonly message: string; readonly seconds: number }
  /** One field was refused (`botToken`, `mobile`, `phone`…): its message goes on that field. */
  | { readonly kind: "field"; readonly field: string; readonly message: string }
  /** Anything else, shown as a notice. */
  | { readonly kind: "message"; readonly message: string };

/** The page's own words for a failure that has none. */
export interface FailureWords {
  readonly network: string;
  readonly unexpected: string;
  readonly tooMany: string;
  /** The API's words in the page's language; without it they are shown as they come. */
  readonly said?: ((message: string) => string) | undefined;
}

/** The words core's error helpers fall back to when the API has nothing more specific to say. */
const BARE_MESSAGES: ReadonlySet<string> = new Set([
  errors.rateLimited().message,
  errors.unavailable().message,
  errors.validation([]).message,
  errors.internal().message,
]);

/** What the API said, in the page's language. */
const saidBy = (message: string, { said }: FailureWords): string => said?.(message) ?? message;

/** The API's words, or the page's when the API's are bare. */
function wordsOf(error: AppError, words: FailureWords): string {
  if (!BARE_MESSAGES.has(error.message)) return saidBy(error.message, words);
  return error.code === "rate_limited" ? words.tooMany : words.unexpected;
}

/**
 * The page's answer to a failed call.
 *
 * @example
 * const refusal = callRefusalOf(error, COPY.errors);
 * if (refusal.kind === "field") showOn(refusal.field, refusal.message);
 */
export function callRefusalOf(error: unknown, words: FailureWords): CallRefusal {
  if (!isAppError(error) || isUnwordedFailure(error) || error.code === "internal")
    return { kind: "message", message: words.unexpected };
  if (error.code === "network_error") return { kind: "message", message: words.network };
  const isWait = error.code === "rate_limited" || error.code === "unavailable";
  if (isWait && error.retryAfterSeconds !== undefined)
    return { kind: "wait", message: wordsOf(error, words), seconds: error.retryAfterSeconds };
  const field = error.details?.find((detail) => detail.path !== undefined && detail.path !== "");
  if (error.code === "validation_failed" && field?.path !== undefined)
    return { kind: "field", field: field.path, message: saidBy(field.message, words) };
  return { kind: "message", message: wordsOf(error, words) };
}
