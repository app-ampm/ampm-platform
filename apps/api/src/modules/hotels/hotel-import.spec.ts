import { HOTEL_IMPORT_COLUMNS, HOTEL_IMPORT_TEMPLATES } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { buildCandidate, headerProblems, slugify, titleCaseSlug } from "./hotel-import.js";

const HOTELS = HOTEL_IMPORT_TEMPLATES.hotels;
/** A hotels row's typed cells, as the reader builds them. */
const candidate = (headers: readonly string[], cells: readonly string[]) =>
  buildCandidate(headers, cells, HOTELS).values;

describe("buildCandidate's list cells", () => {
  it("split at | and at a line break inside the cell, keeping a comma inside an entry", () => {
    expect(
      candidate(["facilities", "nameAliases"], ["Pool | Spa, salon and gym", "Bay Hotel\nThe Bay"]),
    ).toEqual({
      facilities: ["Pool", "Spa, salon and gym"],
      nameAliases: ["Bay Hotel", "The Bay"],
    });
  });
});

describe("headerProblems", () => {
  it("accepts the template's headers in any order, the required ones present", () => {
    expect(headerProblems([...HOTEL_IMPORT_COLUMNS].reverse(), HOTELS)).toEqual([]);
    expect(headerProblems(["name", "destinationSlug"], HOTELS)).toEqual([]);
  });

  it("refuses an unknown, blank or repeated header and a missing required one", () => {
    expect(headerProblems(["destinationSlug", "name", "mystery"], HOTELS)).toEqual([
      "Unknown column(s): mystery. Use the template's headers.",
    ]);
    expect(headerProblems(["destinationSlug", "name", ""], HOTELS)).toEqual([
      "Column(s) 3 have no header.",
    ]);
    expect(headerProblems(["destinationSlug", "name", "city", "city"], HOTELS)).toEqual([
      "Column(s) given twice: city.",
    ]);
    expect(headerProblems(["name"], HOTELS)).toEqual(["Missing column(s): destinationSlug."]);
  });

  it("checks a very wide header row in one pass, as a stray file may carry one", () => {
    const wide = Array.from({ length: 200_000 }, (_, i) => `stray${i}`);
    expect(headerProblems(["destinationSlug", "name", ...wide, ...wide], HOTELS)).toHaveLength(2);
  });

  it("names at most ten unknown headers, each cut short", () => {
    const strays = Array.from({ length: 12 }, (_, i) => `stray${i}${"x".repeat(100)}`);
    const [problem] = headerProblems(["destinationSlug", "name", ...strays], HOTELS);
    expect(problem?.match(/stray/g)).toHaveLength(10);
    expect(problem).not.toContain("x".repeat(61));
  });
});

describe("buildCandidate", () => {
  it("converts number and true/false cells and leaves a blank cell out", () => {
    const headers = [
      "destinationSlug",
      "name",
      "totalRooms",
      "airportDistanceKm",
      "servesAlcohol",
      "brand",
    ];
    expect(candidate(headers, ["udaipur", "The Lake", "84", "12.5", "yes", ""])).toEqual({
      destinationSlug: "udaipur",
      name: "The Lake",
      totalRooms: 84,
      airportDistanceKm: 12.5,
      servesAlcohol: true,
    });
  });

  it("leaves a non-numeric number as its string so the schema reports it", () => {
    expect(candidate(["totalRooms"], ["many"])).toEqual({ totalRooms: "many" });
  });

  it("splits a list cell on |, trims the entries and drops the empty ones", () => {
    expect(candidate(["cuisines", "nameAliases"], [" Indian | Italian ||", "|"])).toEqual({
      cuisines: ["Indian", "Italian"],
    });
  });

  it("passes a text column like imageRef through unchanged", () => {
    expect(candidate(["name", "imageRef"], ["X", "hero.jpg"])).toEqual({
      name: "X",
      imageRef: "hero.jpg",
    });
  });

  it("parses true/false, yes/no and 1/0, in any case", () => {
    expect(candidate(["demoVisible"], ["FALSE"])).toEqual({ demoVisible: false });
    expect(candidate(["publicShowcase"], ["0"])).toEqual({ publicShowcase: false });
    expect(candidate(["isPureVegetarian"], ["No"])).toEqual({ isPureVegetarian: false });
    expect(candidate(["hasSeparateVegKitchen"], ["1"])).toEqual({
      hasSeparateVegKitchen: true,
    });
    expect(candidate(["demoVisible"], ["maybe"])).toEqual({ demoVisible: "maybe" });
  });
});

describe("slugify / titleCaseSlug", () => {
  it("slugifies a name to the slug contract's shape", () => {
    expect(slugify("The Lake Pavilion")).toBe("the-lake-pavilion");
    expect(slugify("  Rosé & Fort!! ")).toBe("ros-fort");
  });

  it("title-cases a slug for a generated destination name", () => {
    expect(titleCaseSlug("north-goa")).toBe("North Goa");
  });
});
