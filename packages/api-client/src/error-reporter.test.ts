import { errors } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import { createErrorReporter } from "./error-reporter";
import { watchUncaughtErrors } from "./uncaught-errors";

function setup(
  answer: () => Promise<Response> = async () => Response.json({ data: { received: true } }),
) {
  const send = vi.fn<typeof fetch>(answer);
  const clock = { now: 1_000_000 };
  const reporter = createErrorReporter({
    baseUrl: "https://api.example.test",
    source: "app",
    platform: "web",
    path: () => "/reset-password#token=abc",
    fetch: send,
    now: () => clock.now,
  });
  const bodies = () => send.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
  return { reporter, send, clock, bodies };
}

/** The client reads its headers before it sends, so a report leaves a few microtasks later. */
const sent = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("createErrorReporter (D-254)", () => {
  it("posts the report without a session, the path without its token", async () => {
    const { reporter, send, bodies } = setup();
    reporter.report("screen", new TypeError("x is undefined"));
    await sent();
    expect(send.mock.calls[0]?.[0]).toBe("https://api.example.test/error-reports");
    expect(bodies()[0]).toMatchObject({
      source: "app",
      scope: "screen",
      name: "TypeError",
      path: "/reset-password",
      platform: "web",
    });
  });

  it("tells the same error once a minute, and at most ten", async () => {
    const { reporter, send, clock } = setup();
    for (let count = 0; count < 3; count += 1) reporter.report("screen", new Error("same"));
    await sent();
    expect(send).toHaveBeenCalledTimes(1);
    for (let count = 0; count < 20; count += 1) reporter.report("screen", new Error(`e${count}`));
    await sent();
    expect(send).toHaveBeenCalledTimes(10);
    clock.now += 60_000;
    reporter.report("screen", new Error("same"));
    await sent();
    expect(send).toHaveBeenCalledTimes(11);
  });

  it("swallows a report that cannot be sent", async () => {
    const { reporter, send } = setup(() => Promise.reject(new TypeError("Failed to fetch")));
    reporter.report("app", new Error("x"));
    await sent(); // an unhandled rejection here would fail the run
    expect(send).toHaveBeenCalled();
  });
});

describe("watchUncaughtErrors", () => {
  it("reports a fault, but not a worded refusal, a lost connection or an event without its error", async () => {
    const { reporter, bodies } = setup();
    const target = new EventTarget();
    watchUncaughtErrors(target as Window, reporter);
    const fire = (type: string, detail: object) =>
      target.dispatchEvent(Object.assign(new Event(type), detail));
    fire("error", { error: new RangeError("too deep") });
    fire("error", { message: "Script error." });
    fire("unhandledrejection", { reason: errors.notFound() });
    fire("unhandledrejection", { reason: new TypeError("Failed to fetch") });
    fire("unhandledrejection", { reason: new Error("left behind") });
    await sent();
    expect(bodies().map(({ scope, message }) => [scope, message])).toEqual([
      ["window", "too deep"],
      ["window", "left behind"],
    ]);
  });
});
