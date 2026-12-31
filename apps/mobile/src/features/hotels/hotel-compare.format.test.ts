import type { HotelCompareItem, HotelRatesView } from "@ampm/core";

import { cellSpoken, compareLines, rateForType } from "./hotel-compare.format";
import { ratesOf, ROOM_RATE, TAX, VEG_PLATE } from "./hotel-page.fixtures";
import { hotelFixture, JAIPUR, summaryFixture } from "./hotels.test-utils";

const NOW = new Date("2026-12-21T06:30:00.000Z");
const JUNE = "2026-06-14T06:30:00.000Z";
const HAVELI_ID = "018f0000-0000-7000-8000-00000000cafe";
const ON_REQUEST: HotelRatesView = { status: "on_request", asOf: null, items: [] };

const pavilion = (overrides: Partial<HotelCompareItem> = {}): HotelCompareItem => ({
  ...hotelFixture(),
  rates: ratesOf("verified", [ROOM_RATE]),
  ...overrides,
});
const haveli = (overrides: Partial<HotelCompareItem> = {}): HotelCompareItem => ({
  ...hotelFixture({ id: HAVELI_ID, name: "Amber Haveli" }),
  rates: ratesOf("verified", [ROOM_RATE]),
  ...overrides,
});

/** A room rate of this many rupees a night. */
const roomAt = (rupees: number) => ({
  ...ROOM_RATE,
  amount: { minor: rupees * 100, currency: "INR" as const },
  amountMax: null,
});

const lineOf = (items: readonly HotelCompareItem[], key: string) =>
  compareLines(items, NOW).find((line) => line.key === key);
const best = (items: readonly HotelCompareItem[], key: string) =>
  lineOf(items, key)
    ?.cells.filter(({ isBest }) => isBest)
    .map(({ hotelId }) => hotelId);

describe("rateForType", () => {
  it("spans every item of the type in the first one's unit (several room categories)", () => {
    const rates = ratesOf("verified", [
      roomAt(18000),
      { ...roomAt(15000), amountMax: { minor: 3200000, currency: "INR" } },
      { ...roomAt(1), unit: "per_event" },
    ]);
    const range = rateForType(rates, "room_rate");
    expect([range?.amount.minor, range?.amountMax?.minor]).toEqual([1500000, 3200000]);
  });

  it("shows no amount when the rates are on request, and none for a type not priced", () => {
    expect(rateForType(ratesOf("on_request", [ROOM_RATE]), "room_rate")).toBeNull();
    expect(rateForType(ratesOf("verified", [ROOM_RATE]), "tax")).toBeNull();
  });
});

describe("compareLines: which lines there are", () => {
  it("gives a line to each rate a hotel prices, and leaves out what none answers", () => {
    const items = [
      pavilion({ totalRooms: null, summary: summaryFixture({ capacity: null }) }),
      haveli({
        totalRooms: null,
        summary: summaryFixture({ capacity: null }),
        rates: ratesOf("verified", [VEG_PLATE, TAX]),
      }),
    ];
    expect(compareLines(items, NOW).map(({ label }) => label)).toEqual([
      "Room, a night",
      "Veg plate",
      "Taxes",
      "Rate checked",
    ]);
  });

  it("gives the place and the stars a line only when the hotels differ on them", () => {
    expect(lineOf([pavilion(), haveli()], "place")).toBeUndefined();
    expect(lineOf([pavilion(), haveli()], "stars")).toBeUndefined();
    const written = [pavilion(), haveli({ starCategory: "5 star" })];
    expect(lineOf(written, "stars")).toBeUndefined();
    const elsewhere = [pavilion(), haveli({ destination: JAIPUR, starCategory: null })];
    expect(lineOf(elsewhere, "place")?.cells.map(({ spoken }) => spoken)).toEqual([
      "Udaipur, Rajasthan",
      "Jaipur, Rajasthan",
    ]);
    expect(lineOf(elsewhere, "stars")?.cells.map(({ text }) => text)).toEqual([
      "5-star",
      "Not given",
    ]);
  });

  it("says who has not answered a line another hotel has", () => {
    const items = [pavilion(), haveli({ totalRooms: null, rates: ratesOf("verified", [TAX]) })];
    expect(lineOf(items, "room_rate")?.cells[1]).toMatchObject({ text: "Not given" });
    expect(lineOf(items, "tax")?.cells[1]).toMatchObject({ text: "18%" });
    expect(lineOf(items, "rooms")?.cells.map(({ text }) => text)).toEqual(["84", "Not given"]);
  });

  it("shows no amount for a hotel whose rates are on request (AC-04)", () => {
    const items = [pavilion(), haveli({ rates: { ...ON_REQUEST, items: [ROOM_RATE] } })];
    expect(lineOf(items, "room_rate")?.cells[1]).toMatchObject({ text: "On request" });
    expect(lineOf(items, "checked")?.cells[1]).toMatchObject({ text: "On request" });
  });
});

describe("compareLines: the best on a line", () => {
  it("is the lowest rate by the middle of its range, and the most guests and rooms", () => {
    // 21,000 in the middle against 20,000: the lower start alone does not win.
    const items = [
      pavilion(),
      haveli({
        rates: ratesOf("verified", [roomAt(20000)]),
        summary: summaryFixture({ capacity: { min: 100, max: 1100 } }),
        totalRooms: 52,
      }),
    ];
    expect(best(items, "room_rate")).toEqual([HAVELI_ID]);
    expect(best(items, "holds")).toEqual([HAVELI_ID]);
    expect(lineOf(items, "holds")?.cells[1]?.text).toBe("1,100");
    expect(best(items, "rooms")).toEqual([pavilion().id]);
  });

  it("is nobody when the hotels are level, or only one can be ranked", () => {
    expect(best([pavilion(), haveli()], "room_rate")).toEqual([]);
    expect(best([pavilion(), haveli({ rates: ON_REQUEST })], "room_rate")).toEqual([]);
    expect(best([pavilion(), haveli({ rates: ON_REQUEST })], "checked")).toEqual([]);
  });

  it("is each of the hotels that share the best of three", () => {
    const third = pavilion({ id: "018f0000-0000-7000-8000-00000000f047", totalRooms: 20 });
    expect(best([pavilion(), haveli(), third], "rooms")).toEqual([pavilion().id, HAVELI_ID]);
  });

  it("never weighs a rate quoted another way against the line's own, and says how it is quoted", () => {
    const items = [
      pavilion(),
      haveli({ rates: ratesOf("verified", [{ ...roomAt(9000), unit: "per_event" }]) }),
    ];
    expect(best(items, "room_rate")).toEqual([]);
    expect(lineOf(items, "room_rate")?.cells[1]?.text).toBe("₹9,000 an event");
  });

  it("is the latest day AMPM checked, by the day and not the minute, and never an old rate", () => {
    const at = (asOf: string) => ratesOf("verified", [ROOM_RATE], asOf);
    const later = haveli({ rates: at("2026-12-01T06:30:00.000Z") });
    expect(best([pavilion(), later], "checked")).toEqual([HAVELI_ID]);
    const sameDay = haveli({ rates: at("2026-11-02T11:00:00.000Z") });
    expect(best([pavilion(), sameDay], "checked")).toEqual([]);
    const stale = haveli({ rates: ratesOf("stale", [ROOM_RATE], JUNE) });
    expect(best([pavilion(), stale], "checked")).toEqual([]);
    expect(lineOf([pavilion(), stale], "checked")?.cells[1]).toMatchObject({
      text: "Old, 14 Jun",
      spoken: "old rate, checked 14 June 2026",
    });
  });
});

describe("what a screen reader hears", () => {
  it("is the amount in full, though the eye gets it short", () => {
    expect(lineOf([pavilion(), haveli()], "room_rate")?.cells[0]).toMatchObject({
      text: "₹18–24K",
      spoken: "₹18,000 to ₹24,000 a night",
    });
  });

  it("names the hotel and the line in every cell, and the best in words, not only in green", () => {
    const cell = { hotelId: HAVELI_ID, text: "900", spoken: "900", isBest: true };
    expect(cellSpoken("Amber Haveli", "Holds", cell)).toBe(
      "Amber Haveli, Holds: 900, the best of these",
    );
    expect(cellSpoken("Amber Haveli", "Holds", { ...cell, isBest: false })).toBe(
      "Amber Haveli, Holds: 900",
    );
  });
});
