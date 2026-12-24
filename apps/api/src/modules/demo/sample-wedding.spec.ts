import { describe, expect, it } from "vitest";

import { sampleWeddingStart } from "./sample-wedding.js";

const DAY_MS = 24 * 60 * 60 * 1000;

describe("sampleWeddingStart (D-316)", () => {
  it("is always a Friday, between 96 and 102 days off", () => {
    for (let day = 0; day < 14; day += 1) {
      const now = new Date(Date.parse("2026-12-20T06:00:00Z") + day * DAY_MS);
      const start = sampleWeddingStart(now);
      const today = Date.parse(now.toISOString().slice(0, 10));
      const ahead = (start.getTime() - today) / DAY_MS;
      expect(start.getUTCDay()).toBe(5);
      expect(ahead).toBeGreaterThanOrEqual(96);
      expect(ahead).toBeLessThanOrEqual(102);
    }
  });

  it("counts from India's day, which has begun while it is still evening in UTC", () => {
    // The 96th day after 27 December is Friday 2 April; after 28 December, a Saturday.
    expect(sampleWeddingStart(new Date("2026-12-27T20:00:00Z")).toISOString()).toBe(
      "2027-04-09T00:00:00.000Z",
    );
    expect(sampleWeddingStart(new Date("2026-12-27T17:00:00Z")).toISOString()).toBe(
      "2027-04-02T00:00:00.000Z",
    );
  });
});
