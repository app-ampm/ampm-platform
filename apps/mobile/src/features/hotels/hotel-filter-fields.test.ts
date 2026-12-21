import { fromMinimum, guestField, MORE_FILTERS, sortLabel, toMinimum } from "./hotel-filter-fields";
import type { HotelFilters } from "./hotels.format";

/** The filters after choosing `value` in the field with this test id. */
function choose(testID: string, value: string, filters: HotelFilters = {}): HotelFilters {
  const field = [guestField(null), ...MORE_FILTERS].find((one) => one.testID === testID);
  if (!field) throw new Error(`no field ${testID}`);
  return field.apply(filters, value);
}

describe("the filter fields (CP-04)", () => {
  it("turn a choice into what the API takes, keeping the other filters", () => {
    expect(choose("hotel-filter-star", "5", { minRooms: 100 })).toEqual({
      star: "5",
      minRooms: 100,
    });
    expect(choose("hotel-filter-rooms", "150")).toEqual({ minRooms: 150 });
    expect(choose("hotel-filter-capacity", "500")).toEqual({ minGuestCapacity: 500 });
    expect(choose("hotel-filter-venue", "indoor")).toEqual({ venueSetting: "indoor" });
    expect(choose("hotel-filter-venue", "outdoor")).toEqual({ venueSetting: "outdoor" });
    expect(choose("hotel-filter-sort", "recently_verified")).toEqual({ sort: "recently_verified" });
    expect(choose("hotel-filter-sort", "name")).toEqual({ sort: "name" });
  });

  it("clear on 'any', and drop a value they do not know", () => {
    const set: HotelFilters = { star: "5", minRooms: 100, venueSetting: "indoor", sort: "name" };
    expect(choose("hotel-filter-star", "any", set).star).toBeUndefined();
    expect(choose("hotel-filter-rooms", "any", set).minRooms).toBeUndefined();
    expect(choose("hotel-filter-venue", "any", set).venueSetting).toBeUndefined();
    expect(choose("hotel-filter-venue", "underwater", set).venueSetting).toBeUndefined();
    expect(choose("hotel-filter-sort", "any", set).sort).toBeUndefined();
  });

  it("read back the choice the filters hold, one of the options each offers", () => {
    const set: HotelFilters = {
      star: "4",
      minRooms: 50,
      venueSetting: "outdoor",
      sort: "recently_verified",
      minGuestCapacity: 160,
    };
    for (const field of [guestField(160), ...MORE_FILTERS]) {
      const held = field.valueOf(set);
      expect(held).not.toBe("any");
      expect(field.options.map(({ value }) => value)).toContain(held);
      expect(field.valueOf({})).toBe("any");
    }
  });
});

describe("a minimum as a choice", () => {
  it("goes there and back, with 'any' for none", () => {
    expect([toMinimum("300"), toMinimum("any")]).toEqual([300, undefined]);
    expect([fromMinimum(300), fromMinimum(undefined)]).toEqual(["300", "any"]);
  });
});

describe("sortLabel", () => {
  it("says the order the hotels are in, the API's own being the best fit", () => {
    expect(sortLabel({})).toBe("Best fit first");
    expect(sortLabel({ sort: "relevance" })).toBe("Best fit first");
    expect(sortLabel({ sort: "name" })).toBe("Name, A to Z");
    expect(sortLabel({ sort: "recently_verified" })).toBe("Newest rates first");
  });
});
