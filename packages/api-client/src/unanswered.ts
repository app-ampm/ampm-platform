import { isAppError, type ErrorCode } from "@ampm/core";

const UNANSWERED: readonly ErrorCode[] = [
  "network_error",
  "app_outdated",
  "internal",
  "unavailable",
  "rate_limited",
];

/**
 * Whether a request failed to get an answer, rather than being refused (signed out, not allowed, gone):
 * what was read before still stands, and asking again may work. An answer nobody can read counts as none.
 *
 * @example
 * if (me.isError && !isUnanswered(me.error)) return <Redirect href="/sign-in" />;
 */
export function isUnanswered(error: unknown): boolean {
  return !isAppError(error) || UNANSWERED.includes(error.code);
}
