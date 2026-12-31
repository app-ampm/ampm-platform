import type { DestinationBrowseItem } from "@ampm/core";

import { JAIPUR, UDAIPUR } from "./hotels.test-utils";
import { placeRegion, placeRegions, placesLine, placeWhere } from "./places.format";

const place = (overrides: Partial<DestinationBrowseItem>): DestinationBrowseItem => ({
  ...UDAIPUR,
  hotelCount: 1,
  ...overrides,
});

describe("where a place is", () => {
  it("is the region staff filed it under, else its state", () => {
    expect(placeRegion({ region: "Mewar", state: "Rajasthan" })).toBe("Mewar");
    expect(placeRegion(UDAIPUR)).toBe("Rajasthan");
    expect(placeRegion({ region: null, state: null })).toBeNull();
  });

  it("reads region then state under the name, and never says one twice", () => {
    expect(placeWhere({ region: "Mewar", state: "Rajasthan" })).toBe("Mewar, Rajasthan");
    expect(placeWhere({ region: "Goa", state: "Goa" })).toBe("Goa");
    expect(placeWhere({ region: null, state: null })).toBe("");
  });
});

describe("placesLine", () => {
  it("counts the hotels and the places once they are known", () => {
    expect(placesLine(undefined)).toBeUndefined();
    expect(placesLine([])).toBeUndefined();
    expect(placesLine([place({ hotelCount: 1 })])).toBe("1 hotel, in one place");
    expect(placesLine([place({ hotelCount: 14 }), place({ ...JAIPUR, hotelCount: 11 })])).toBe(
      "25 hotels, in two places",
    );
  });
});

describe("placeRegions", () => {
  it("counts the places in each region, the fullest first and then by name", () => {
    const places = [
      place({ name: "Goa", state: "Goa" }),
      place({}),
      place({ ...JAIPUR }),
      place({ name: "Agra", state: "Uttar Pradesh" }),
    ];
    expect(placeRegions(places)).toEqual([
      { name: "Rajasthan", count: 2 },
      { name: "Goa", count: 1 },
      { name: "Uttar Pradesh", count: 1 },
    ]);
  });

  it("leaves out a place nobody has filed anywhere", () => {
    expect(placeRegions([place({ region: null, state: null })])).toEqual([]);
  });
});
