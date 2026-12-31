import { watchUncaughtErrors } from "@ampm/api-client/uncaught-errors";

import { errorReporter } from "./error-reporter";

/**
 * Reports what no boundary catches in the browser: an error in an event handler or a rejected promise
 * (D-254).
 *
 *   reportUncaughtErrors(); // app/_layout.tsx, as the app loads
 */
export function reportUncaughtErrors(): void {
  // The export draws no page on a server, but Expo's tools may load this file without a window.
  if (typeof window !== "undefined") watchUncaughtErrors(window, errorReporter);
}
