import { describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../logger.service.js";
import type { ErrorSource } from "./error-tracker.js";
import { reportCrashes } from "./process-crash.js";
import { MAX_PER_MINUTE, SentryErrorTracker } from "./sentry-error-tracker.js";

const failure = (source: ErrorSource = "api") => ({
  source,
  event: "request.failed",
  name: "Error",
  message: "x",
});

function setup(answer: () => Promise<Response> = async () => new Response("{}")) {
  const send = vi.fn<typeof fetch>(answer);
  const logger = { warn: vi.fn() };
  const clock = { now: new Date("2026-12-21T05:00:00Z") };
  const tracker = new SentryErrorTracker({
    dsn: "http://abc@glitchtip:8000/1",
    environment: "production",
    logger,
    fetch: send,
    now: () => clock.now,
  });
  return { tracker, send, logger, clock };
}

describe("SentryErrorTracker (D-254)", () => {
  it("posts an envelope with the project's key", async () => {
    const { tracker, send } = setup();
    tracker.capture(failure());
    await tracker.flush();
    const [url, init] = send.mock.calls[0] ?? [];
    expect(url).toBe("http://glitchtip:8000/api/1/envelope/");
    expect(init?.headers).toMatchObject({
      "x-sentry-auth": expect.stringContaining("sentry_key=abc"),
    });
  });

  it("never throws, and logs a failure once a minute", async () => {
    const refused = setup(async () => new Response("", { status: 403 }));
    refused.tracker.capture(failure());
    refused.tracker.capture(failure());
    await refused.tracker.flush();
    expect(refused.logger.warn.mock.calls).toEqual([
      ["error_tracking.failed", { reason: "Error: answered 403" }],
    ]);
    const down = setup(() => Promise.reject(new TypeError("fetch failed")));
    down.tracker.capture(failure());
    await expect(down.tracker.flush()).resolves.toBeUndefined();
  });

  it("sends at most so many a minute of each source, so the public cannot hide the API's", async () => {
    const { tracker, send, clock } = setup();
    for (let sent = 0; sent < MAX_PER_MINUTE + 5; sent += 1) tracker.capture(failure("site"));
    tracker.capture(failure("api"));
    expect(send).toHaveBeenCalledTimes(MAX_PER_MINUTE + 1);
    clock.now = new Date(clock.now.getTime() + 60_000);
    tracker.capture(failure("site"));
    expect(send).toHaveBeenCalledTimes(MAX_PER_MINUTE + 2);
    await tracker.flush();
  });
});

describe("reportCrashes", () => {
  it("logs an uncaught error, waits for the tracker, then stops with 1", async () => {
    const steps: string[] = [];
    const listeners: ((error: unknown) => void)[] = [];
    const target = {
      once: vi.fn((_event: string, listener: (error: unknown) => void) => listeners.push(listener)),
      exit: vi.fn((code: number) => steps.push(`exit ${code}`)),
    };
    const logger = { error: vi.fn(() => steps.push("logged")) };
    const tracker = { capture: vi.fn(), flush: async () => void steps.push("flushed") };
    reportCrashes(logger as unknown as AppLogger, tracker, target as unknown as NodeJS.Process);
    listeners[0]?.(new Error("boom"));
    await vi.waitFor(() => expect(steps).toEqual(["logged", "flushed", "exit 1"]));
  });
});
