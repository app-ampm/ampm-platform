import { describe, expect, it } from "vitest";

import { whenItHappened } from "./when-it-happened.js";

const NOW = new Date("2027-02-13T15:00:00.000Z");

describe("whenItHappened", () => {
  it("is what the phone says, for one that was without a signal", () => {
    const told = "2027-02-13T14:05:00.000Z";
    expect(whenItHappened(told, NOW).toISOString()).toBe(told);
  });

  it("is now where the phone says nothing, or runs ahead", () => {
    expect(whenItHappened(undefined, NOW)).toBe(NOW);
    expect(whenItHappened("2027-02-13T15:20:00.000Z", NOW)).toBe(NOW);
  });
});
