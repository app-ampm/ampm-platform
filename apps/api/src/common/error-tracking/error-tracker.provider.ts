import type { FactoryProvider } from "@nestjs/common";
import { createLogger } from "@ampm/core";

import { ENV, type Env } from "../../env.js";
import { ErrorTracker, NoErrorTracker } from "./error-tracker.js";
import { SentryErrorTracker } from "./sentry-error-tracker.js";

/** GlitchTip when SENTRY_DSN names it, else no tracking (D-254). */
export function errorTrackerFor(env: Env): ErrorTracker {
  if (!env.SENTRY_DSN) return new NoErrorTracker();
  return new SentryErrorTracker({
    dsn: env.SENTRY_DSN,
    environment: env.NODE_ENV,
    release: env.APP_RELEASE,
    // A logger of its own: AppLogger feeds the tracker, so a failure logged there would come back.
    logger: createLogger({ service: "ampm-api" }, { level: env.LOG_LEVEL }),
  });
}

export const ERROR_TRACKER_PROVIDER: FactoryProvider<ErrorTracker> = {
  provide: ErrorTracker,
  inject: [ENV],
  useFactory: errorTrackerFor,
};
