/** Which part of AMPM met the error. */
export type ErrorSource = "api" | "worker" | "app" | "site";

/** One error for the tracker: what happened and where, with no person's data in it. */
export interface TrackedError {
  readonly source: ErrorSource;
  /** What failed, as the log names it ("request.failed", "ui.crash"). */
  readonly event: string;
  readonly name: string;
  readonly message: string;
  readonly stack?: string | undefined;
  /** The log's fields, redacted: the job, the route, the request id. */
  readonly fields?: Readonly<Record<string, unknown>> | undefined;
  /** The signed-in person's record id, to count how many people met it; never a name or an address. */
  readonly userId?: string | undefined;
}

/**
 * Where errors are sent (D-254): GlitchTip on AMPM's own server when SENTRY_DSN is set, nowhere
 * otherwise. Reporting never fails or delays what reports: `capture` returns at once and throws nothing.
 *
 * @example
 * tracker.capture({ source: "api", event: "request.failed", name: "TypeError", message: "x is undefined" });
 */
export abstract class ErrorTracker {
  abstract capture(error: TrackedError): void;
  /** Resolves once what was captured is sent or given up on, for a process about to stop. */
  abstract flush(): Promise<void>;
}

/** Keeps nothing: development, tests, and production until GlitchTip runs. */
export class NoErrorTracker extends ErrorTracker {
  capture(): void {}
  async flush(): Promise<void> {}
}
