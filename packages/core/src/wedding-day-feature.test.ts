import { describe, expect, it } from "vitest";

import { isWeddingDayOn } from "./wedding-day-feature";

describe("isWeddingDayOn", () => {
  it("needs the weddings' switch and its own", () => {
    expect(isWeddingDayOn({ weddings: true, wedding_day: true })).toBe(true);
    expect(isWeddingDayOn({ wedding_day: true })).toBe(false);
    expect(isWeddingDayOn({ weddings: true, guests: true })).toBe(false);
    expect(isWeddingDayOn({})).toBe(false);
  });
});
