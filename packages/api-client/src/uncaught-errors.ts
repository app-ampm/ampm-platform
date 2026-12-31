import type { ErrorReporter } from "./error-reporter";

/**
 * Reports what nothing in the page caught: a thrown error and a rejected promise.
 *
 * @example
 * watchUncaughtErrors(window, reporter); // once, as the page starts
 */
export function watchUncaughtErrors(
  target: Pick<Window, "addEventListener">,
  reporter: ErrorReporter,
): void {
  // An event without its error (a cross-origin script, a resize loop) says nothing to act on.
  target.addEventListener("error", (event) => {
    if (event.error) reporter.report("window", event.error);
  });
  target.addEventListener("unhandledrejection", (event) => {
    reporter.report("window", event.reason);
  });
}
