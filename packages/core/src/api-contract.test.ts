import { describe, expect, it } from "vitest";

import { CONTRACT, isContractServed, OLDEST_CONTRACT } from "./api-contract";

describe("the contract of an app (D-462)", () => {
  it.each([
    ["none, as the website", undefined, true],
    ["nonsense", "one", true],
    ["the oldest served", "3", true],
    ["a newer one", "4", true],
    ["one from before it", "2", false],
  ])("is served or not: %s", (_, header, isServed) => {
    expect(isContractServed(header, 3)).toBe(isServed);
  });

  it("serves the app of this very version", () => {
    expect(isContractServed(String(CONTRACT))).toBe(true);
    expect(OLDEST_CONTRACT).toBeLessThanOrEqual(CONTRACT);
  });
});
