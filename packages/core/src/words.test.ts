import { describe, expect, it } from "vitest";

import { capitalised, countWord, listInWords } from "./words";

describe("countWord", () => {
  it("writes a small count as a word and a large one as a figure", () => {
    expect([0, 1, 4, 10, 11].map(countWord)).toEqual(["no", "one", "four", "ten", "11"]);
  });
});

describe("listInWords", () => {
  it("joins names as a sentence does", () => {
    const names = ["Mehendi", "Haldi", "Sangeet"];
    expect([0, 1, 2, 3].map((count) => listInWords(names.slice(0, count)))).toEqual([
      "",
      "Mehendi",
      "Mehendi and Haldi",
      "Mehendi, Haldi and Sangeet",
    ]);
  });
});

describe("capitalised", () => {
  it("opens a sentence", () => {
    expect(capitalised("four venues")).toBe("Four venues");
    expect(capitalised("")).toBe("");
  });
});
