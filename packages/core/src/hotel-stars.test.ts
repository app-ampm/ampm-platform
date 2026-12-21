import { describe, expect, it } from "vitest";

import { catalogueStars, starsLabel } from "./hotel-stars";
import { HOTEL_STAR_CATEGORIES } from "./schemas/hotel-form-options";

describe("a hotel's star category", () => {
  it("is kept as its number however a plain rating is written, and in its own words otherwise", () => {
    for (const plain of ["5", "5 star", "5-star", "5 Stars", " 5 star "])
      expect(catalogueStars(plain)).toBe("5");
    expect(HOTEL_STAR_CATEGORIES.map(catalogueStars)).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
      "5 star deluxe",
      "Heritage",
      "Not star-rated",
    ]);
  });

  it("reads the same whichever way it is stored, and never says star twice", () => {
    for (const plain of ["5", "5 star", "5-star"]) expect(starsLabel(plain)).toBe("5-star");
    expect(starsLabel("4.5")).toBe("4.5-star");
    expect(HOTEL_STAR_CATEGORIES.map(starsLabel)).toEqual([
      "1-star",
      "2-star",
      "3-star",
      "4-star",
      "5-star",
      "5-star deluxe",
      "Heritage",
      "Not star-rated",
    ]);
  });
});
