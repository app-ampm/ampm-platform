import { describe, expect, it } from "vitest";

import { isQuietTime, nextMessageTime } from "./message-hours";

/** A moment by the clock in India. */
const india = (time: string, day = "2026-12-25"): Date => new Date(`${day}T${time}+05:30`);

describe("when guests may be written to (D-372)", () => {
  it.each([
    ["00:00:00", true],
    ["08:59:59", true],
    ["09:00:00", false],
    ["20:59:59", false],
    ["21:00:00", true],
    ["23:59:59", true],
  ])("at %s in India: quiet is %s", (time, isQuiet) => {
    expect(isQuietTime(india(time))).toBe(isQuiet);
  });

  it("keeps a moment inside the hours as it is", () => {
    expect(nextMessageTime(india("12:15:00"))).toEqual(india("12:15:00"));
  });

  it("waits for nine the same morning before it, and the next one after nine at night", () => {
    expect(nextMessageTime(india("03:20:00"))).toEqual(india("09:00:00"));
    expect(nextMessageTime(india("21:00:00"))).toEqual(india("09:00:00", "2026-12-26"));
    expect(nextMessageTime(india("23:30:00", "2026-12-31"))).toEqual(
      india("09:00:00", "2027-01-01"),
    );
  });
});
