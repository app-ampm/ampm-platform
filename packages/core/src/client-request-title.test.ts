import { describe, expect, it } from "vitest";

import { clientRequestTitle } from "./client-request-title";
import { isWellFormedText } from "./schemas/common";

describe("what a family's request is called", () => {
  it.each([
    ["Can we have more flowers? Mum would love it.", "Can we have more flowers?"],
    ["Hi Ritu, can we have more flowers? Thank you", "Can we have more flowers?"],
    ["Namaste!\nPlease move the haldi indoors.", "Please move the haldi indoors"],
    ["Good morning Ritu ji. The stage is too small", "The stage is too small"],
    ["We can pay 2.5 lakh more for lights", "We can pay 2.5 lakh more for lights"],
    ["क्या हल्दी अंदर हो सकती है। धन्यवाद", "क्या हल्दी अंदर हो सकती है"],
    ["history of the hotel", "History of the hotel"],
    ["Hello", "Hello"],
    ["Hi!", "Hi!"],
  ])("%j is called %j", (words, title) => {
    expect(clientRequestTitle(words)).toBe(title);
  });

  it("is cut at a word, with the marks before the cut left off", () => {
    const words = `Please ask the band, ${"the caterers and ".repeat(8)}the florist`;
    const title = clientRequestTitle(words);
    expect(title.length).toBeLessThanOrEqual(90);
    expect(title).toMatch(/[a-z]…$/);
    expect(words.startsWith(title.slice(0, -1))).toBe(true);
    expect(words.charAt(title.length - 1)).toMatch(/[ ,]/);
  });

  it("never cuts a character in half", () => {
    const title = clientRequestTitle("🎉".repeat(200));
    expect([...title]).toHaveLength(90);
    expect(isWellFormedText(title)).toBe(true);
  });
});
