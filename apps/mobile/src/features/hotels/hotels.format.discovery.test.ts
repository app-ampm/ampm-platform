import { activeFilterCount, destinationBrowseSubtitle, parseCompareIds } from "./hotels.format";
import { UDAIPUR } from "./hotels.test-utils";

/* The discovery list's formatting: the filter count, the compare route's ids, a destination's subtitle. */

describe("discovery filters", () => {
  it("counts the active filters, ignoring the cleared or zero ones", () => {
    expect(activeFilterCount({})).toBe(0);
    expect(activeFilterCount({ star: "5" })).toBe(1);
    expect(
      activeFilterCount({
        star: "5",
        minGuestCapacity: 500,
        minRooms: 100,
        verifiedRatesOnly: true,
      }),
    ).toBe(4);
    // verifiedRatesOnly counts only when on; a 0 minimum is not a real filter (the backend ignores it).
    expect(activeFilterCount({ verifiedRatesOnly: false })).toBe(0);
    expect(activeFilterCount({ minRooms: 0 })).toBe(0);
  });
});

describe("parseCompareIds", () => {
  it("normalises the compare route's ids, whether a comma string, a repeated array, or absent", () => {
    expect(parseCompareIds("a,b,c")).toEqual(["a", "b", "c"]);
    expect(parseCompareIds(" a , , b ")).toEqual(["a", "b"]); // trims and drops blanks
    // expo-router hands a repeated ?ids=a&ids=b back as an array — it must not crash on .split.
    expect(parseCompareIds(["a", "b"])).toEqual(["a", "b"]);
    expect(parseCompareIds(undefined)).toEqual([]);
    expect(parseCompareIds("")).toEqual([]);
  });
});

describe("destinationBrowseSubtitle", () => {
  it("counts the destination's hotels and names where it is", () => {
    expect(destinationBrowseSubtitle({ ...UDAIPUR, hotelCount: 5 })).toBe("5 hotels · Rajasthan");
    expect(destinationBrowseSubtitle({ ...UDAIPUR, hotelCount: 1 })).toBe("1 hotel · Rajasthan");
  });

  it("prefers the region over the state, and falls back to the count alone", () => {
    expect(destinationBrowseSubtitle({ ...UDAIPUR, region: "Lake District", hotelCount: 2 })).toBe(
      "2 hotels · Lake District",
    );
    expect(
      destinationBrowseSubtitle({ ...UDAIPUR, region: null, state: null, hotelCount: 3 }),
    ).toBe("3 hotels");
  });
});
