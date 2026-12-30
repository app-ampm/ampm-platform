import { describe, expect, it } from "vitest";

import { isTimeToNote } from "./last-here.js";

const NOW = new Date("2027-01-05T10:00:00.000Z");
const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000);

describe("isTimeToNote", () => {
  it("notes somebody's first request, and then every five minutes", () => {
    expect(isTimeToNote(null, NOW)).toBe(true);
    expect(isTimeToNote(minutesAgo(1), NOW)).toBe(false);
    expect(isTimeToNote(minutesAgo(4), NOW)).toBe(false);
    expect(isTimeToNote(minutesAgo(5), NOW)).toBe(true);
    expect(isTimeToNote(minutesAgo(600), NOW)).toBe(true);
  });
});
