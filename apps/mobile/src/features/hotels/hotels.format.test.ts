import type {
  ClientRateItemView,
  HotelRatesView,
  HotelRoomClientView,
  HotelVenueClientView,
} from "@ampm/core";

import {
  destinationLabel,
  facilitiesLine,
  headlineRate,
  holdsLabel,
  hotelCountLabel,
  percentLabel,
  rateItemLabel,
  rateUnitLabel,
  roomMetaLine,
  venueCapacities,
  venueKindLine,
  venueTypeLabel,
} from "./hotels.format";
import { ROOM_EXTRAS, UDAIPUR, VENUE_EXTRAS } from "./hotels.test-utils";

const AS_OF = "2026-11-02T06:30:00.000Z";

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

function rates(
  status: HotelRatesView["status"],
  items: readonly ClientRateItemView[],
): HotelRatesView {
  return { status, asOf: AS_OF, items: [...items] };
}

function venue(overrides: Partial<HotelVenueClientView> = {}): HotelVenueClientView {
  return {
    id: "018f0000-0000-7000-8000-000000000a01",
    name: "The Durbar Ballroom",
    venueType: "ballroom",
    ...VENUE_EXTRAS,
    isIndoor: true,
    areaSqm: 1200,
    capacityBanquet: 500,
    capacityTheatre: 700,
    capacityReception: 900,
    facilities: ["Stage", "Dance floor"],
    description: "A pillarless hall.",
    ...overrides,
  };
}

function room(overrides: Partial<HotelRoomClientView> = {}): HotelRoomClientView {
  return {
    id: "018f0000-0000-7000-8000-000000000b01",
    name: "Lake-View Suite",
    ...ROOM_EXTRAS,
    roomCount: 24,
    maxOccupancy: 3,
    sizeSqm: 65,
    facilities: ["Balcony"],
    description: "Corner suites.",
    ...overrides,
  };
}

describe("hotel labels", () => {
  it("names where a hotel is", () => {
    expect(destinationLabel(UDAIPUR)).toBe("Udaipur, Rajasthan");
    expect(destinationLabel({ ...UDAIPUR, state: null })).toBe("Udaipur");
  });

  it("says how many guests the hotel holds, grouping thousands, and nothing when unknown", () => {
    expect(holdsLabel({ min: 500, max: 900 })).toBe("Holds 900");
    expect(holdsLabel({ min: 200, max: 1100 })).toBe("Holds 1,100");
    expect(holdsLabel(null)).toBeNull();
  });

  it("counts results, saying when the page stops short of the end", () => {
    expect(hotelCountLabel(1, false)).toBe("1 hotel");
    expect(hotelCountLabel(14, false)).toBe("14 hotels");
    expect(hotelCountLabel(50, true)).toBe("50+ hotels");
  });
});

describe("rates", () => {
  it("heads the footer with the room rate, then the wedding package, never a percentage", () => {
    const tax = item({ itemType: "tax", unit: "percent", amountMax: null });
    const plate = item({ itemType: "per_plate_veg", unit: "per_plate" });
    const wedding = item({ itemType: "wedding_package", unit: "per_event" });
    expect(headlineRate(rates("verified", [tax, plate, wedding, item({})]))?.itemType).toBe(
      "room_rate",
    );
    expect(headlineRate(rates("verified", [tax, plate, wedding]))?.itemType).toBe(
      "wedding_package",
    );
    expect(headlineRate(rates("verified", [tax, plate]))?.itemType).toBe("per_plate_veg");
    expect(headlineRate(rates("verified", [tax]))).toBeNull();
  });

  it("names a rate and what it is quoted for, as the staff screens list them", () => {
    expect(rateItemLabel("per_plate_veg")).toBe("Per plate, veg");
    expect(rateUnitLabel("per_event")).toBe("per event");
  });

  it("shows no headline amount for rates on request, even with items", () => {
    expect(headlineRate(rates("on_request", [item({})]))).toBeNull();
  });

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

describe("venues, rooms and their labels", () => {
  it("names a venue's kind and setting", () => {
    expect(venueTypeLabel("ballroom")).toBe("Ballroom");
    expect(venueTypeLabel("other")).toBe("Venue");
    expect(venueKindLine(venue({ venueType: "lawn", setting: "outdoor", isIndoor: false }))).toBe(
      "Lawn, outdoor",
    );
    expect(venueKindLine(venue({ venueType: "terrace", setting: "semi_open" }))).toBe(
      "Terrace, covered or semi-open",
    );
  });

  it("says how a venue seats people, only the layouts it gave", () => {
    expect(venueCapacities(venue())).toBe("Banquet 500, reception 900, theatre 700");
    expect(venueCapacities(venue({ capacityBanquet: null, capacityReception: 1200 }))).toBe(
      "Reception 1,200, theatre 700",
    );
    const unknown = { capacityBanquet: null, capacityReception: null, capacityTheatre: null };
    expect(venueCapacities(venue(unknown))).toBe("");
  });

  it("names a room category's size and lists amenities, dropping what is unknown", () => {
    expect(roomMetaLine(room())).toBe("24 rooms, sleeps 3, 65 m²");
    expect(roomMetaLine(room({ roomCount: 1, sizeSqm: null }))).toBe("1 room, sleeps 3");
    expect(roomMetaLine(room({ roomCount: null, sizeSqm: null }))).toBe("Sleeps 3");
    expect(roomMetaLine(room({ roomCount: null, maxOccupancy: null, sizeSqm: null }))).toBe("");
    expect(facilitiesLine(["Wi-Fi", "Spa"])).toBe("Wi-Fi, Spa");
    expect(facilitiesLine([])).toBeNull();
    expect(facilitiesLine(null)).toBeNull();
  });
});
