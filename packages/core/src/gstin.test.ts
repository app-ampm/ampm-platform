import { describe, expect, it } from "vitest";

import { normaliseGstin } from "./gstin";

describe("normaliseGstin", () => {
  it.each([
    ["as printed", "08ABCDE1234F1Z5"],
    ["in small letters", "08abcde1234f1z5"],
    ["with spaces and hyphens", " 08 ABCDE-1234-F 1Z5 "],
  ])("keeps one %s", (_, text) => {
    expect(normaliseGstin(text)).toBe("08ABCDE1234F1Z5");
  });

  it.each([
    ["too short", "08ABCDE1234F1"],
    ["too long", "08ABCDE1234F1Z55"],
    ["a state there is none of", "45ABCDE1234F1Z5"],
    ["state 00", "00ABCDE1234F1Z5"],
    ["a PAN in the wrong order", "081234ABCDEF1Z5"],
    ["no Z before the check", "08ABCDE1234F1X5"],
    ["empty", ""],
  ])("refuses one that is %s", (_, text) => {
    expect(normaliseGstin(text)).toBeNull();
  });
});
