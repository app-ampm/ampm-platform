import { randomUUID } from "node:crypto";
import type { Logger } from "@ampm/core";

import { ErrorTracker, type ErrorSource, type TrackedError } from "./error-tracker.js";
import { envelopeOf, parseDsn, sentryEvent, type EventOrigin } from "./sentry-event.js";

const TIMEOUT_MS = 3000;
const WINDOW_MS = 60_000;

/** A flood tells nothing its first errors did not. Counted per source, so the public can't hide ours. */
export const MAX_PER_MINUTE = 30;

export interface SentryErrorTrackerOptions extends EventOrigin {
  readonly dsn: string;
  /** Told when an event could not be sent. Never the logger that feeds this tracker. */
  readonly logger: Pick<Logger, "warn">;
  readonly fetch?: typeof fetch | undefined;
  readonly now?: (() => Date) | undefined;
}

/**
 * Sends errors to GlitchTip in Sentry's envelope format (D-254) with one plain request each: no SDK, no
 * retry and no queue. An event that cannot be sent is dropped, and the first failure of each minute is
 * logged: the API's own log already holds the error.
 *
 * @example
 * new SentryErrorTracker({ dsn: env.SENTRY_DSN, environment: "production", logger });
 */
export class SentryErrorTracker extends ErrorTracker {
  private readonly target: ReturnType<typeof parseDsn>;
  private readonly sending = new Set<Promise<void>>();
  private windowStart = 0;
  private counts = new Map<ErrorSource | "failure", number>();

  constructor(private readonly options: SentryErrorTrackerOptions) {
    super();
    this.target = parseDsn(options.dsn);
  }

  capture(error: TrackedError): void {
    const at = this.options.now?.() ?? new Date();
    if (this.count(error.source, at) > MAX_PER_MINUTE) return;
    const sending = this.send(error, at)
      .catch((failure: unknown) => this.logFailure(failure, at))
      .finally(() => this.sending.delete(sending));
    this.sending.add(sending);
  }

  async flush(): Promise<void> {
    await Promise.all(this.sending);
  }

  private async send(error: TrackedError, at: Date): Promise<void> {
    const event = sentryEvent(error, this.options, randomUUID().replaceAll("-", ""), at);
    const response = await (this.options.fetch ?? fetch)(this.target.url, {
      method: "POST",
      headers: {
        "content-type": "application/x-sentry-envelope",
        "x-sentry-auth": `Sentry sentry_version=7, sentry_client=ampm/1, sentry_key=${this.target.key}`,
      },
      body: envelopeOf(event, at),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`answered ${response.status}`);
  }

  private logFailure(failure: unknown, at: Date): void {
    if (this.count("failure", at) > 1) return;
    this.options.logger.warn("error_tracking.failed", { reason: String(failure) });
  }

  /** This minute's count of a kind, with this one. */
  private count(kind: ErrorSource | "failure", at: Date): number {
    if (at.getTime() - this.windowStart >= WINDOW_MS) {
      this.windowStart = at.getTime();
      this.counts = new Map();
    }
    const count = (this.counts.get(kind) ?? 0) + 1;
    this.counts.set(kind, count);
    return count;
  }
}
