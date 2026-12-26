import { areDatesOpen } from "./dates-open";

describe("whether a wedding's days may still move", () => {
  it.each([
    ["planning", true],
    ["ready", true],
    ["live", false],
    ["closure", false],
    ["closed", false],
  ] as const)("says so of one that is %s: %s", (status, isOpen) => {
    expect(areDatesOpen({ datesTentative: true, status })).toBe(isOpen);
    expect(areDatesOpen({ datesTentative: false, status })).toBe(false);
  });
});
