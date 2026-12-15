import { describe, expect, it } from "vitest";

import {
  areaText,
  figureText,
  roomUnitsText,
  venueDimensionsText,
  venueLayoutsText,
} from "./hotel-row-text";

describe("hotel row text (staff TW-22, client CP-05)", () => {
  it("groups figures the Indian way", () => {
    expect(figureText(129_200)).toBe("1,29,200");
    expect(figureText(30.5)).toBe("30.5");
  });

  it("gives an area in both units, m² first for staff and the published sq ft first for clients", () => {
    expect(areaText(45, 484)).toBe("45 m² (484 sq ft)");
    expect(areaText(45, 484, { publishedFirst: true })).toBe("484 sq ft (45 m²)");
    expect(areaText(45, null, { publishedFirst: true })).toBe("45 m²");
    expect(areaText(null, 484)).toBe("484 sq ft");
    expect(areaText(null, null)).toBeNull();
  });

  it("counts a room category in its unit type's noun", () => {
    expect(roomUnitsText(4, "villa")).toBe("4 villas");
    expect(roomUnitsText(1, null)).toBe("1 room");
    expect(roomUnitsText(2, "other")).toBe("2 units");
    expect(roomUnitsText(null, "suite")).toBeNull();
  });

  it("reads a venue's dimensions and other layouts", () => {
    expect(venueDimensionsText({ lengthM: 30, widthM: 20.5, ceilingHeightM: 6 })).toBe(
      "30 × 20.5 m, 6 m ceiling",
    );
    expect(venueDimensionsText({ lengthM: 30, widthM: null, ceilingHeightM: 6 })).toBe(
      "6 m ceiling",
    );
    expect(venueDimensionsText({ lengthM: null, widthM: null, ceilingHeightM: null })).toBeNull();
    expect(
      venueLayoutsText([
        { layout: "Cluster", max: 300 },
        { layout: "U", max: 40, min: 30 },
      ]),
    ).toEqual(["Cluster up to 300", "U 30 to 40"]);
  });
});
