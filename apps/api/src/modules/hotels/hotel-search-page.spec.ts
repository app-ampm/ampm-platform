import { describe, expect, it } from "vitest";

import { rankedPage } from "./hotel-search-page.js";
import { likePattern } from "./hotel-search.repository.js";

const names = new Map([
  ["a", "Amber Fort Palace"],
  ["b", "Bay View"],
  ["c", "Coral Sands"],
]);
const ranked = [
  { hotelId: "c", rank: 0.4 },
  { hotelId: "x", rank: 2 }, // matched, but out of the principal's reach
  { hotelId: "b", rank: 1.5 },
  { hotelId: "a", rank: 0.4 },
];

describe("rankedPage (D-224)", () => {
  it("drops what the principal may not see, best first, a tie by name", () => {
    expect(rankedPage(ranked, names, undefined, 10)).toEqual({
      ids: ["b", "a", "c"],
      nextCursor: null,
    });
  });

  it("pages after the cursor, and ends the list on a cursor no longer in it", () => {
    expect(rankedPage(ranked, names, undefined, 2)).toEqual({ ids: ["b", "a"], nextCursor: "a" });
    expect(rankedPage(ranked, names, "a", 2)).toEqual({ ids: ["c"], nextCursor: null });
    expect(rankedPage(ranked, names, "x", 2)).toEqual({ ids: [], nextCursor: null });
  });
});

describe("likePattern", () => {
  it("escapes LIKE's wildcards, so the text matches only itself", () => {
    expect(likePattern("50%_off\\")).toBe("%50\\%\\_off\\\\%");
    expect(likePattern("Udaipur")).toBe("%udaipur%");
  });
});
