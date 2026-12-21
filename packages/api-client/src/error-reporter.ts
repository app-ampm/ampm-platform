import {
  errorReportOf,
  errorReportResponse,
  isAppError,
  type ErrorReport,
  type ErrorReportScope,
} from "@ampm/core";

import { createApiClient } from "./client";

const MAX_PER_WINDOW = 10;
const WINDOW_MS = 60_000;

/** What a browser throws when a request cannot leave or is stopped: the connection, not a fault of ours. */
const CONNECTION_WORDS =
  /failed to fetch|load failed|networkerror|network request failed|aborted|script error/i;

export interface ErrorReporterOptions extends Pick<ErrorReport, "source" | "platform"> {
  readonly baseUrl: string;
  /** The page now open. Its query and fragment are dropped. */
  readonly path?: (() => string | undefined) | undefined;
  readonly fetch?: typeof fetch | undefined;
  readonly now?: (() => number) | undefined;
}

export interface ErrorReporter {
  /** Tells AMPM's API of an error (D-254). Returns at once; a report that cannot be sent is dropped. */
  report(scope: ErrorReportScope, error: unknown): void;
}

/** An error nothing caught that is worth telling: not a refusal the API worded, nor a lost connection. */
function isFault(error: unknown): boolean {
  if (isAppError(error)) return false;
  return !(error instanceof Error && CONNECTION_WORDS.test(`${error.name} ${error.message}`));
}

/**
 * Tells AMPM's API of the errors an app meets, so they reach the error tracker. The same error is told
 * once a minute and at most ten errors are, however often a screen fails.
 *
 * @example
 * const reporter = createErrorReporter({ baseUrl, source: "app", platform: "ios" });
 * reporter.report("screen", error);
 */
export function createErrorReporter(options: ErrorReporterOptions): ErrorReporter {
  const { source, platform, path, now = Date.now } = options;
  const api = createApiClient({ baseUrl: options.baseUrl, fetch: options.fetch });
  let told = new Set<string>();
  let windowStart = 0;

  const isNew = (report: ErrorReport): boolean => {
    if (now() - windowStart >= WINDOW_MS) {
      windowStart = now();
      told = new Set();
    }
    const key = `${report.name}: ${report.message}`;
    if (told.has(key) || told.size >= MAX_PER_WINDOW) return false;
    told.add(key);
    return true;
  };

  return {
    report(scope, error) {
      if (scope === "window" && !isFault(error)) return;
      const report = errorReportOf(error, { source, scope, platform, path: path?.() });
      if (!isNew(report)) return;
      const request = { method: "POST", body: report, schema: errorReportResponse } as const;
      api
        .request("/error-reports", { ...request, anonymous: true, keepalive: true })
        .catch(() => undefined);
    },
  };
}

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
