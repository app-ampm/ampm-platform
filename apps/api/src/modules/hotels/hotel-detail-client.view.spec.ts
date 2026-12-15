import { describe, expect, it } from "vitest";

import { Prisma } from "../../generated/prisma/client.js";
import {
  type AccessRow,
  type FoodRow,
  toAccessClientView,
  toFoodClientView,
  toRoomClientView,
  toVenueClientView,
} from "./hotel-detail-client.view.js";
import type { HotelDetailRow } from "./hotels.repository.js";

/* The client detail's rooms, venues, access and food (CP-05; Slice 12). Synthetic data only. */

type Venue = HotelDetailRow["venues"][number];
type Room = HotelDetailRow["rooms"][number];

const venue: Venue = {
  id: "018f0000-0000-7000-8000-000000000a01",
  name: "Synthetic Lawn",
  venueType: "lawn",
  setting: null,
  isIndoor: false,
  areaSqm: 929,
  areaSqft: 10_000,
  lengthM: new Prisma.Decimal("40.50"),
  widthM: null,
  ceilingHeightM: null,
  prefunctionAreaSqm: null,
  prefunctionAreaSqft: null,
  capacityBanquet: 400,
  capacityTheatre: null,
  capacityReception: 650,
  otherLayouts: [{ layout: "Cluster", max: 300 }, "not a layout"],
  capacityNotes: "600 to 650 floating",
  facilities: ["Stage", 42],
  description: null,
};

const room: Room = {
  id: "018f0000-0000-7000-8000-000000000b01",
  name: "Synthetic Cottage",
  unitType: "cottage",
  viewLabel: "Garden",
  bedConfiguration: "Two twin beds",
  roomCount: 8,
  maxOccupancy: 3,
  sizeSqm: 45,
  sizeSqft: 484,
  facilities: null,
  description: null,
};

describe("toVenueClientView", () => {
  it("reads decimals as numbers, an old venue's setting from is_indoor, and only well-formed layouts", () => {
    const view = toVenueClientView(venue);
    expect(view).toMatchObject({
      setting: "outdoor",
      areaSqft: 10_000,
      lengthM: 40.5,
      otherLayouts: [{ layout: "Cluster", max: 300 }],
      capacityNotes: "600 to 650 floating",
      facilities: ["Stage"],
    });
  });
});

describe("toRoomClientView", () => {
  it("carries the room's kind, view, beds and the size the hotel published", () => {
    expect(toRoomClientView(room)).toMatchObject({
      unitType: "cottage",
      viewLabel: "Garden",
      bedConfiguration: "Two twin beds",
      sizeSqm: 45,
      sizeSqft: 484,
    });
  });
});

describe("toAccessClientView and toFoodClientView", () => {
  const access: AccessRow = {
    locality: "Synthetic Ghat",
    city: "Udaipur",
    state: "Rajasthan",
    postalCode: "313001",
    mapsUrl: "https://maps.app.goo.gl/synthetic",
    airportName: "Synthetic Airport",
    airportDistanceKm: new Prisma.Decimal("22.5"),
    airportDriveMinutes: 40,
    railwayStationName: null,
    railwayDistanceKm: null,
    railwayDriveMinutes: null,
    cityCentreDistanceKm: new Prisma.Decimal("3.0"),
    cityCentreDriveMinutes: 10,
    accessNotes: null,
  };
  const food: FoodRow = {
    cuisines: ["Indian", 7],
    isPureVegetarian: null,
    hasSeparateVegKitchen: true,
    servesAlcohol: false,
  };

  it("gives the access with distances as numbers, and the food with a null left as not said", () => {
    expect(toAccessClientView(access)).toMatchObject({
      airportDistanceKm: 22.5,
      cityCentreDistanceKm: 3,
      railwayDistanceKm: null,
    });
    expect(toFoodClientView(food)).toEqual({
      cuisines: ["Indian"],
      isPureVegetarian: null,
      hasSeparateVegKitchen: true,
      servesAlcohol: false,
    });
  });
});
