import { BALLROOM, TERRACE } from "./hotel-page.fixtures";
import {
  venueFit,
  venueMoreLines,
  venueNumbersLine,
  venuePlaceLine,
  venuesLead,
  venueViews,
} from "./hotel-venues.format";

const LAWN = {
  ...TERRACE,
  id: "lawn",
  name: "The Lawn",
  venueType: "lawn",
  lengthM: 45,
  widthM: 28,
  capacityBanquet: 350,
  capacityReception: 500,
} as const;

describe("venueViews", () => {
  it("draws only the venues whose length and width the hotel gave, with a table for every ten", () => {
    const { drawn, undrawn } = venueViews([BALLROOM, LAWN, { ...LAWN, id: "half", widthM: null }]);
    expect(drawn).toEqual([
      { id: "lawn", lengthM: 45, widthM: 28, isOpenAir: true, tables: 35, venue: LAWN },
    ]);
    expect(undrawn.map(({ id }) => id)).toEqual([BALLROOM.id, "half"]);
  });

  it("draws no tables where the hotel has not said how many it seats", () => {
    const { drawn } = venueViews([{ ...LAWN, capacityBanquet: null, setting: "indoor" }]);
    expect(drawn[0]).toMatchObject({ tables: null, isOpenAir: false });
  });
});

describe("a venue in words", () => {
  it("says what it is and how large, in sides or in floor area", () => {
    expect(venuePlaceLine(LAWN)).toBe("Outdoor lawn, 45 × 28 m");
    expect(venuePlaceLine(BALLROOM)).toBe("Indoor ballroom, 1,200 m²");
    expect(venuePlaceLine({ ...TERRACE, setting: "semi_open" })).toBe("Semi-open terrace");
  });

  it("gives seated and standing, and rows of chairs only where there is no other number", () => {
    expect(venueNumbersLine(BALLROOM)).toBe("500 seated, 900 standing");
    expect(venueNumbersLine(TERRACE)).toBe("180 standing");
    const rows = { ...TERRACE, capacityReception: null, capacityTheatre: 60 };
    expect(venueNumbersLine(rows)).toBe("60 seated in rows");
    expect(venueNumbersLine({ ...rows, capacityTheatre: null })).toBe("");
  });

  it("adds everything else the hotel said, and nothing twice", () => {
    expect(venueMoreLines(BALLROOM)).toEqual([
      "A pillarless hall overlooking the lake.",
      "700 seated in rows",
      "Stage, Dance floor",
    ]);
    const lawn = {
      ...LAWN,
      areaSqm: 1260,
      ceilingHeightM: 6,
      prefunctionAreaSqft: 1_000,
      prefunctionAreaSqm: 93,
      otherLayouts: [{ layout: "Cluster", max: 300 }],
      capacityNotes: "450 to 500 floating",
    };
    expect(venueMoreLines(lawn)).toEqual([
      "Floor area 1,260 m²",
      "6 m ceiling",
      "Also seats: Cluster up to 300",
      "Pre-function area 1,000 sq ft (93 m²)",
      "450 to 500 floating",
    ]);
  });
});

describe("venueFit", () => {
  it("measures the venue against everyone, seated first and then standing", () => {
    expect(venueFit(BALLROOM, 260)).toEqual({ text: "Seats all 260", isTooSmall: false });
    expect(venueFit(BALLROOM, 700)).toEqual({ text: "Holds 700 standing", isTooSmall: false });
    expect(venueFit(BALLROOM, 1200)).toEqual({ text: "Too small for 1,200", isTooSmall: true });
  });

  it("never measures rows of chairs, and says nothing while either number is missing", () => {
    // 90 standing and 140 in rows: the hotel's own line says it holds 90, so 140 guests do not fit.
    const rows = { ...TERRACE, capacityReception: 90, capacityTheatre: 140 };
    expect(venueFit(rows, 140)?.isTooSmall).toBe(true);
    expect(venueFit({ ...rows, capacityReception: null }, 50)).toBeNull();
    expect(venueFit(BALLROOM, null)).toBeNull();
  });
});

describe("venuesLead", () => {
  it("says what the drawings are, or why there are none", () => {
    expect(venuesLead(true, 260)).toBe(
      "Each one drawn at the same scale, with tables for your 260 guests.",
    );
    expect(venuesLead(true, null)).toBe("Each one drawn at the same scale, with tables of ten.");
    expect(venuesLead(false, 260)).toBe(
      "The hotel hasn’t given us their sizes, so they aren’t drawn here.",
    );
  });
});
