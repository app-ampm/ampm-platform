import type { FunctionGivenNumbers, GivenNumbers, Plates } from "@ampm/core";

/* The numbers a hotel was given, for the tests of whatever shows them (D-381). Every name is made up. */

const id = (suffix: string): string => `018f0000-0000-7000-8000-00000060${suffix}`;

export const FIRST_ID = id("0001");
export const LAST_ID = id("0002");

export const PLATES: Plates = {
  guests: 20,
  diets: [
    { diet: "veg", guests: 14 },
    { diet: "non_veg", guests: 6 },
  ],
  children: 5,
  infants: 0,
};

export const givenFixture = (overrides: Partial<GivenNumbers> = {}): GivenNumbers => ({
  id: LAST_ID,
  plates: PLATES,
  givenTo: "The hotel, banquets",
  givenAt: "2026-11-05T06:30:00.000Z",
  givenBy: { id: id("0101"), name: "Ritu Rao" },
  ...overrides,
});

/** A function with 22 coming, of whom the hotel has been told 20. */
export const numbersFixture = (
  overrides: Partial<FunctionGivenNumbers> = {},
): FunctionGivenNumbers => ({
  id: id("0201"),
  name: "Haldi",
  kind: "haldi",
  date: "2027-02-12",
  startTime: "10:00",
  isOff: false,
  now: { ...PLATES, guests: 22, diets: [...PLATES.diets, { diet: "jain", guests: 2 }] },
  given: [givenFixture()],
  ...overrides,
});

export const NOBODY: Plates = { guests: 0, diets: [], children: 0, infants: 0 };
