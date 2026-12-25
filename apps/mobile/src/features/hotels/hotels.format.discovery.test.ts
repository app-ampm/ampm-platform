import { parseCompareIds } from "./compare-address";
import { activeFilterCount } from "./hotels.format";

/* The search's filter count and the compare route's ids. */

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
    expect(activeFilterCount({ venueSetting: "outdoor", minRooms: 20 })).toBe(2);
    // The order is not a filter: clearing the filters keeps no hotel out because of it.
    expect(activeFilterCount({ sort: "name" })).toBe(0);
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
