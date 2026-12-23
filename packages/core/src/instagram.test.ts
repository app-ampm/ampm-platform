import { describe, expect, it } from "vitest";

import { normaliseInstagramHandle } from "./instagram";

describe("normaliseInstagramHandle", () => {
  it.each([
    ["with its @", "@MonsoonFrames"],
    ["without it", " monsoonframes "],
    ["as the profile's address", "https://www.instagram.com/monsoonframes/"],
    ["as an address with more after it", "instagram.com/monsoonframes?hl=en"],
  ])("keeps one written %s", (_, text) => {
    expect(normaliseInstagramHandle(text)).toBe("monsoonframes");
  });

  it.each([
    ["with a space", "monsoon frames"],
    ["on another site", "https://example.com/monsoonframes"],
    ["empty", "@"],
    ["over 30 characters", "a".repeat(31)],
  ])("refuses one %s", (_, text) => {
    expect(normaliseInstagramHandle(text)).toBeNull();
  });
});
