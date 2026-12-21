import { afterEach, describe, expect, it, vi } from "vitest";

import { loadEnv } from "../env.js";
import { NoErrorTracker, type TrackedError } from "./error-tracking/error-tracker.js";
import { AppLogger } from "./logger.service.js";

const ENVIRONMENT = loadEnv({
  DATABASE_URL: "postgresql://localhost:5432/unused",
  IDENTITY_PROVIDER: "local",
  IDENTITY_LOCAL_SECRET: "x".repeat(32),
});

function setup(worker = false) {
  const tracked: TrackedError[] = [];
  const tracker = new NoErrorTracker();
  tracker.capture = (error?: TrackedError) => void (error && tracked.push(error));
  return { tracked, logger: new AppLogger({ ...ENVIRONMENT, JOB_WORKER: worker }, tracker) };
}

describe("AppLogger and the error tracker (D-254)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("tracks what it logs as an error, with the thrown error's words and stack", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { logger, tracked } = setup(true);
    const cause = new TypeError("x is undefined");
    logger.error("job.dead_lettered", { job: "crm.sweep", error: String(cause) }, cause);
    expect(tracked).toEqual([
      expect.objectContaining({
        source: "worker",
        event: "job.dead_lettered",
        name: "TypeError",
        message: "x is undefined",
        stack: cause.stack,
        fields: { job: "crm.sweep" },
      }),
    ]);
  });

  it("tracks an error logged without a cause by its event, and nothing below an error", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { logger, tracked } = setup();
    logger.warn("job.retry");
    logger.error("admin.partition_blocked", { month: "2027-02" });
    expect(tracked).toHaveLength(1);
    expect(tracked[0]).toMatchObject({ source: "api", name: "admin.partition_blocked" });
  });
});
