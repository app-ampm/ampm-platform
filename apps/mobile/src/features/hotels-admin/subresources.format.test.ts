import { hotelRoomUnitType, hotelVenueSetting, hotelVenueType } from "@ampm/core";

import { roomCategoryViewFixture, venueViewFixture } from "./hotels-admin.test-utils";
import {
  CAPACITY_LABEL,
  countHeading,
  roomCountText,
  roomDetail,
  UNIT_TYPE_CHOICES,
  unitTypeLabel,
  VENUE_SETTINGS,
  VENUE_TYPES,
  venueDetail,
  venueSettingLabel,
  venueSize,
  venueTypeLabel,
} from "./subresources.format";

describe("subresources.format", () => {
  describe("the labels and the pickers' order", () => {
    it("offers every venue type once, in an explicit order with Other last", () => {
      expect([...VENUE_TYPES].sort()).toEqual([...hotelVenueType.options].sort());
      expect(VENUE_TYPES[VENUE_TYPES.length - 1]).toBe("other");
      expect(VENUE_TYPES.map(venueTypeLabel)).toEqual([
        "Ballroom",
        "Lawn",
        "Poolside",
        "Rooftop",
        "Courtyard",
        "Beach",
        "Terrace",
        "Garden",
        "Amphitheatre",
        "Meeting room",
        "Lounge",
        "Other",
      ]);
    });

    it("offers Not set and then every unit type", () => {
      expect(UNIT_TYPE_CHOICES).toEqual(["unset", ...hotelRoomUnitType.options]);
      expect(UNIT_TYPE_CHOICES.map(unitTypeLabel)).toEqual([
        "Not set",
        "Room",
        "Suite",
        "Villa",
        "Cottage",
        "Tent",
        "Tent suite",
        "Apartment",
        "Other",
      ]);
    });

    it("names the three settings, and what each capacity counts (decision 11)", () => {
      expect(VENUE_SETTINGS).toEqual([...hotelVenueSetting.options]);
      expect(VENUE_SETTINGS.map(venueSettingLabel)).toEqual([
        "Indoor",
        "Outdoor",
        "Covered or semi-open",
      ]);
      expect(CAPACITY_LABEL).toEqual({
        capacityBanquet: "Seated (dinner at round tables)",
        capacityTheatre: "Theatre (rows of chairs)",
        capacityReception: "Floating (standing reception or cocktails)",
      });
    });
  });

  describe("a kind of room", () => {
    it("counts the rooms, and joins the occupancy and the size that are given", () => {
      expect(roomCountText(roomCategoryViewFixture())).toBe("20 rooms");
      expect(roomDetail(roomCategoryViewFixture())).toBe("Sleeps 3, 45 m²");
    });

    it("counts in the unit type's noun and gives both units, the view and the beds", () => {
      const villas = roomCategoryViewFixture({
        unitType: "villa",
        roomCount: 4,
        sizeSqm: 120,
        sizeSqft: 1292,
        viewLabel: "Lake view",
        bedConfiguration: "King or twin",
      });
      expect(roomCountText(villas)).toBe("4 villas");
      expect(roomDetail(villas)).toBe("Sleeps 3, 120 m² (1,292 sq ft), Lake view, King or twin");
      expect(roomCountText(roomCategoryViewFixture({ unitType: "tent_suite", roomCount: 1 }))).toBe(
        "1 tent suite",
      );
    });

    it("names a unit type with no count, singularises one room and says when none is given", () => {
      expect(roomCountText(roomCategoryViewFixture({ roomCount: null, unitType: "suite" }))).toBe(
        "Suite",
      );
      expect(roomCountText(roomCategoryViewFixture({ roomCount: 1 }))).toBe("1 room");
      const bare = roomCategoryViewFixture({ roomCount: null, maxOccupancy: null, sizeSqm: null });
      expect(roomCountText(bare)).toBe("Not given");
      expect(roomDetail(bare)).toBe("");
    });
  });

  describe("a venue", () => {
    it("names the type, the setting and how many it seats, then what else it holds", () => {
      expect(venueDetail(venueViewFixture())).toBe("Ballroom, indoor, seats 300");
      expect(venueSize(venueViewFixture())).toBe("500 standing, 400 in rows, 500 m²");
    });

    it("gives both units, then the dimensions, the layouts and the pre-function area", () => {
      const terrace = venueViewFixture({
        venueType: "terrace",
        setting: "semi_open",
        isIndoor: false,
        areaSqm: 279,
        areaSqft: 3000,
        lengthM: 30.5,
        widthM: 9,
        ceilingHeightM: 4.25,
        capacityTheatre: null,
        otherLayouts: [{ layout: "Classroom", max: 120 }],
        prefunctionAreaSqm: 60,
        prefunctionAreaSqft: null,
      });
      expect(venueDetail(terrace)).toBe("Terrace, covered or semi-open, seats 300");
      expect(venueSize(terrace)).toBe(
        "500 standing, 279 m² (3,000 sq ft), 30.5 × 9 m, 4.25 m ceiling, 1 other layout, " +
          "pre-function 60 m²",
      );
    });

    it("keeps to the type and setting when nothing else is known", () => {
      const lawn = venueViewFixture({
        venueType: "lawn",
        setting: "outdoor",
        isIndoor: false,
        areaSqm: null,
        capacityBanquet: null,
        capacityTheatre: null,
        capacityReception: null,
      });
      expect(venueDetail(lawn)).toBe("Lawn, outdoor");
      expect(venueSize(lawn)).toBe("");
    });
  });

  it("counts a section in words", () => {
    expect(countHeading(0, "venue", "venues")).toBe("Venues");
    expect(countHeading(1, "venue", "venues")).toBe("One venue");
    expect(countHeading(4, "venue", "venues")).toBe("Four venues");
  });
});
