import { describe, expect, it } from "vitest";

import { erased } from "./erased.js";

describe("what the history says of something erased", () => {
  it("names the last day a backup may still hold it, by the calendar in India", () => {
    expect(erased(new Date("2026-12-28T06:00:00Z"))).toEqual({
      erased: true,
      inBackupsUntil: "2027-01-18",
    });
    expect(erased(new Date("2026-12-28T20:00:00Z")).inBackupsUntil).toBe("2027-01-19");
  });
});
