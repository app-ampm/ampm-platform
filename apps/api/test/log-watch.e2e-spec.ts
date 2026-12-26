import { describe, expect, it } from "vitest";

import { givenAwayBy } from "./log-watch.js";

/* The watch every e2e test has on the server's log (AC-27.5): that it sees what it is there to see. */

const line = (fields: object): string =>
  JSON.stringify({ level: "info", event: "something", time: "2026-12-26T18:22:15.916Z", fields });

describe("what a line of the log gives away", () => {
  it.each([
    ["an email address", { message: "sent to meera.kapoor@example.com" }],
    ["a phone number", { error: "no route to +919876543210" }],
    ["a phone number", { error: "no route to 9876543210" }],
    ["a sign-in", { headers: "Bearer abc" }],
    ["a sign-in", { said: "eyJhbGciOiJIUzI1NiJ9.e30" }],
    ["somebody's name", { error: 'Unique constraint failed for "Meera Kapoor"' }],
  ])("says %s of %o", (what, fields) => {
    expect(givenAwayBy(line(fields), ["Meera Kapoor"])).toBe(what);
  });

  it("says nothing of ids, times, addresses of pages and counts", () => {
    const harmless = {
      requestId: "7d7f4702-dda9-4e61-bca8-987654321012",
      path: "/guests-admin/guests?limit=50",
      at: "2026-12-26T18:22:15.916Z",
      count: 720,
    };
    expect(givenAwayBy(line(harmless), ["Meera Kapoor"])).toBeNull();
  });
});
