import type { ClientRateItemView } from "@ampm/core";

import {
  destinationLabel,
  facilitiesLine,
  hotelCountLabel,
  percentLabel,
  venueTypeLabel,
} from "./hotels.format";
import { UDAIPUR } from "./hotels.test-utils";

function item(overrides: Partial<ClientRateItemView>): ClientRateItemView {
  return {
    itemType: "room_rate",
    amount: { minor: 1800000, currency: "INR" },
    amountMax: { minor: 2400000, currency: "INR" },
    unit: "per_night",
    inclusions: null,
    ...overrides,
  };
}

describe("hotel labels", () => {
  it("names where a hotel is", () => {
    expect(destinationLabel(UDAIPUR)).toBe("Udaipur, Rajasthan");
    expect(destinationLabel({ ...UDAIPUR, state: null })).toBe("Udaipur");
  });

  it("counts results, saying when the page stops short of the end", () => {
    expect(hotelCountLabel(1, false)).toBe("1 hotel");
    expect(hotelCountLabel(14, false)).toBe("14 hotels");
    expect(hotelCountLabel(50, true)).toBe("50+ hotels");
  });
});

describe("rates", () => {
  it("reads a percentage item's amounts as hundredths of a percent", () => {
    expect(
      percentLabel(
        item({ unit: "percent", amount: { minor: 1800, currency: "INR" }, amountMax: null }),
      ),
    ).toBe("18%");
    expect(
      percentLabel(
        item({
          unit: "percent",
          amount: { minor: 1800, currency: "INR" },
          amountMax: { minor: 2000, currency: "INR" },
        }),
      ),
    ).toBe("18–20%");
  });
});

describe("venues and facilities", () => {
  it("names a venue's kind", () => {
    expect(venueTypeLabel("ballroom")).toBe("Ballroom");
    expect(venueTypeLabel("other")).toBe("Venue");
  });

  it("lists facilities in a line, and nothing when there are none", () => {
    expect(facilitiesLine(["Wi-Fi", "Spa"])).toBe("Wi-Fi, Spa");
    expect(facilitiesLine([])).toBeNull();
    expect(facilitiesLine(null)).toBeNull();
  });
});
