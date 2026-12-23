import { describe, expect, it } from "vitest";

import { toStoredWords, toWords } from "./invitation-words.js";

/* What a version says, between how it is stored and how it is read (D-338). */

const NONE = { messageText: null, messageTextBride: null, messageTextGroom: null };

describe("the words of an invitation", () => {
  it("are written to everyone, or to each side, and never keep what was there before", () => {
    expect(toStoredWords([])).toEqual(NONE);
    expect(toStoredWords([{ side: "both", text: "All" }])).toEqual({ ...NONE, messageText: "All" });
    const each = toStoredWords([
      { side: "groom", text: "His" },
      { side: "bride", text: "Hers" },
    ]);
    expect(each).toEqual({ ...NONE, messageTextBride: "Hers", messageTextGroom: "His" });
  });

  it("read the bride's side before the groom's, and leave out a side with none yet", () => {
    const stored = { ...NONE, messageTextBride: "Hers", messageTextGroom: "His" };
    expect(toWords(stored).map(({ side }) => side)).toEqual(["bride", "groom"]);
    expect(toWords({ ...NONE, messageTextGroom: "His" })).toEqual([{ side: "groom", text: "His" }]);
    expect(toWords(NONE)).toEqual([]);
  });
});
