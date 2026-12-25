import { describe, expect, it } from "vitest";

import { eating, platesSince } from "./plate-changes";
import type { Plates } from "./schemas/given-numbers";

const GIVEN: Plates = {
  guests: 40,
  diets: [
    { diet: "veg", guests: 30 },
    { diet: "non_veg", guests: 10 },
  ],
  children: 4,
  infants: 1,
};

describe("platesSince", () => {
  it("says nothing while nothing has changed, however the foods are listed", () => {
    expect(platesSince(GIVEN, GIVEN)).toEqual([]);
    expect(platesSince(GIVEN, { ...GIVEN, diets: [...GIVEN.diets].reverse() })).toEqual([]);
  });

  it("counts each number that is more or fewer, a food nobody ate before among them", () => {
    const now: Plates = {
      guests: 43,
      diets: [
        { diet: "veg", guests: 28 },
        { diet: "non_veg", guests: 10 },
        { diet: "jain", guests: 4 },
        { diet: null, guests: 1 },
      ],
      children: 4,
      infants: 0,
    };
    expect(platesSince(GIVEN, now)).toEqual([
      { of: "guests", by: 3 },
      { of: { diet: "veg" }, by: -2 },
      { of: { diet: "jain" }, by: 4 },
      { of: { diet: null }, by: 1 },
      { of: "infants", by: -1 },
    ]);
  });

  it("shows a change of food alone, when as many come", () => {
    const now = { ...GIVEN, diets: [{ diet: "veg" as const, guests: 40 }] };
    expect(platesSince(GIVEN, now).map(({ by }) => by)).toEqual([10, -10]);
  });
});

describe("eating", () => {
  it("is zero for a food nobody eats", () => {
    expect(eating(GIVEN, "vegan")).toBe(0);
    expect(eating(GIVEN, "veg")).toBe(30);
  });
});
