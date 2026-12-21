import { createLogger, type Logger } from "@ampm/core";

import { errorReporter } from "@/lib/error-reporter";

const crashLogger = createLogger({ app: "mobile" });

/** Where a boundary caught the crash: one screen (the navigation kept working) or the whole app. */
export type CrashScope = "screen" | "app";

/**
 * Logs a crash a boundary caught, through the core logger (code.md: never `console`): the error's
 * name and message only, never the component tree or its props, which can carry a person's data. Then
 * tells AMPM's API, which passes it to the error tracker (D-254).
 *
 *   useEffect(() => logCrash("screen", error), [error]);
 */
export function logCrash(
  scope: CrashScope,
  error: Error,
  logger: Logger = crashLogger,
  reporter = errorReporter,
): void {
  logger.error("ui.crash", { scope, name: error.name, message: error.message });
  reporter.report(scope, error);
}
