import { describe, expect, it } from "vitest";

import type { TrackedError } from "./error-tracker.js";
import { envelopeOf, parseDsn, sentryEvent } from "./sentry-event.js";

const AT = new Date("2026-12-21T05:00:00Z");
const ORIGIN = { environment: "production", release: "ampm-prod-app:abc" };
const ERROR: TrackedError = {
  source: "api",
  event: "request.failed",
  name: "TypeError",
  message: "No price for asha@example.com",
  stack: [
    "TypeError: No price for asha@example.com",
    "    at Rates.price (/repo/apps/api/dist/rates.js:10:5)",
    "    at async run (/repo/node_modules/lib/index.js:3:1)",
    "    at node:internal/process:95:5",
  ].join("\n"),
  fields: { route: "GET /rates/:id", detail: { to: "asha@example.com" } },
  userId: "0192f3a0-7d3e-7b1a-9c2f-0000000000d4",
};
const event = (error: TrackedError = ERROR) => sentryEvent(error, ORIGIN, "e".repeat(32), AT);

describe("sentryEvent (D-254)", () => {
  it("says what failed, where, and nothing of whom but a record id", () => {
    const made = event();
    expect(made).toMatchObject({
      platform: "node",
      environment: "production",
      release: "ampm-prod-app:abc",
      transaction: "request.failed",
      tags: { source: "api", event: "request.failed" },
      extra: { route: "GET /rates/:id", detail: '{"to":"[email]"}' },
      user: { id: ERROR.userId },
    });
    expect(made.exception.values[0]).toMatchObject({
      type: "TypeError",
      value: "No price for [email]",
    });
    expect(JSON.stringify(made)).not.toContain("asha@example.com");
  });

  it("reads the stack oldest call first, marking AMPM's own code", () => {
    const frames = event().exception.values[0]?.stacktrace?.frames;
    expect(frames?.map(({ function: fn, in_app, lineno }) => [fn, in_app, lineno])).toEqual([
      ["?", false, 95],
      ["run", false, 3],
      ["Rates.price", true, 10],
    ]);
  });

  it("reads a Safari stack, without the address's query", () => {
    const stack = "render@https://app.example.test/index-ab.js?x=1:2:33\n@https://a.test/b.js:4:5";
    const frames = event({ ...ERROR, source: "app", stack }).exception.values[0]?.stacktrace
      ?.frames;
    expect(frames?.at(-1)).toMatchObject({
      function: "render",
      filename: "https://app.example.test/index-ab.js",
    });
  });

  it("makes one issue of the same throw on the server, of the same words in a browser", () => {
    expect(event({ ...ERROR, message: "Other words" }).fingerprint).toEqual(event().fingerprint);
    const inApp: TrackedError = { ...ERROR, source: "app" };
    const otherWords = event({ ...inApp, message: "Other words" });
    expect(otherWords.fingerprint).not.toEqual(event(inApp).fingerprint);
    const bare = { ...ERROR, stack: undefined };
    expect(event({ ...bare, message: "Other" }).fingerprint).not.toEqual(event(bare).fingerprint);
  });

  it("keeps only the last line of Prisma's words, which quote the query's values", () => {
    const message = 'Invalid `user.create()`\n{ name: "Asha" }\n\nUnique constraint failed';
    const made = event({ ...ERROR, name: "PrismaClientKnownRequestError", message });
    expect(made.exception.values[0]?.value).toBe("Unique constraint failed");
  });

  it("travels as three lines of JSON", () => {
    const lines = envelopeOf(event(), AT).split("\n");
    expect(lines).toHaveLength(3);
    expect(JSON.parse(lines[1] ?? "")).toEqual({ type: "event" });
  });
});

describe("parseDsn", () => {
  it("names the envelope address and key, and refuses a DSN without them", () => {
    expect(parseDsn("http://abc@glitchtip:8000/1")).toEqual({
      url: "http://glitchtip:8000/api/1/envelope/",
      key: "abc",
    });
    expect(() => parseDsn("http://glitchtip:8000/1")).toThrow("SENTRY_DSN");
  });
});
