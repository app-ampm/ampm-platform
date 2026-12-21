import type { DestinationBrowseItem } from "@ampm/core";

import { JAIPUR, UDAIPUR } from "./hotels.test-utils";
import {
  placeRegion,
  placeRegions,
  placesTitle,
  placeWhere,
  showCountLabel,
} from "./places.format";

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

describe("the places page's words", () => {
  it("counts the places once they are known", () => {
    expect(placesTitle(undefined)).toBe("Places to marry");
    expect(placesTitle(0)).toBe("Places to marry");
    expect(placesTitle(1)).toBe("1 place to marry");
    expect(placesTitle(14)).toBe("14 places to marry");
  });

  it("names what a place's button shows, or that there is nothing to show", () => {
    expect(showCountLabel(14)).toBe("Show 14 hotels");
    expect(showCountLabel(1)).toBe("Show 1 hotel");
    expect(showCountLabel(0)).toBe("No hotels here yet");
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
