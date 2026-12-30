import { describe, expect, it } from "vitest";

import {
  hotelAccessClientView,
  hotelDetailView,
  hotelFoodClientView,
  hotelRoomClientView,
  hotelVenueClientView,
} from "./hotel-detail-client.js";
import { hotelView } from "./hotels.js";
import { mediaGalleryItem } from "./media.js";

/*
 * The client hotel detail (CP-05) as Slice 12 widens it: access, food, the Maps link, the total event
 * space, rooms and venues in the hotel's own units, and photos naming their room or venue. Every model is
 * strict, so the INTERNAL fields (booking terms, name variants, coordinates; decision 12) cannot ride
 * along. Synthetic data only.
 */

const ID = "018f0000-0000-7000-8000-000000000000";

const access = {
  locality: "Synthetic Lakeside",
  city: "Udaipur",
  state: "Rajasthan",
  postalCode: "313001",
  mapsUrl: "https://maps.app.goo.gl/synthetic",
  airportName: "Synthetic Airport",
  airportDistanceKm: 22.5,
  airportDriveMinutes: 40,
  railwayStationName: null,
  railwayDistanceKm: null,
  railwayDriveMinutes: null,
  cityCentreDistanceKm: 3,
  cityCentreDriveMinutes: 10,
  accessNotes: null,
};

const food = {
  cuisines: ["Indian", "Italian"],
  isPureVegetarian: false,
  hasSeparateVegKitchen: true,
  servesAlcohol: null,
};

const venue = {
  id: "018f0000-0000-7000-8000-000000000a01",
  name: "Synthetic Durbar Hall",
  venueType: "ballroom",
  setting: "indoor",
  isIndoor: true,
  areaSqm: 1115,
  areaSqft: 12_000,
  lengthM: 40,
  widthM: 28,
  ceilingHeightM: 6.5,
  prefunctionAreaSqm: null,
  prefunctionAreaSqft: null,
  capacityBanquet: 500,
  capacityTheatre: 700,
  capacityReception: 900,
  otherLayouts: [{ layout: "Cluster", max: 300, min: 250 }],
  capacityNotes: "450 to 500 seated",
  facilities: ["Stage"],
  description: "A pillarless hall.",
};

const room = {
  id: "018f0000-0000-7000-8000-000000000b01",
  name: "Synthetic Lake Suite",
  unitType: "suite",
  viewLabel: "Lake",
  bedConfiguration: "One king bed",
  roomCount: 24,
  maxOccupancy: 3,
  sizeSqm: 60,
  sizeSqft: 650,
  facilities: ["Balcony"],
  description: null,
};

const detail = {
  id: ID,
  slug: "synthetic-lake-pavilion",
  name: "Synthetic Lake Pavilion",
  brand: null,
  starCategory: "5",
  destination: {
    id: ID,
    name: "Udaipur",
    slug: "udaipur",
    region: null,
    state: "Rajasthan",
    country: "India",
  },
  address: null,
  description: null,
  website: null,
  totalRooms: 84,
  streetViewRef: null,
  lastVerifiedAt: "2026-12-01T00:00:00.000Z",
  coverUrl: null,
  summary: { ratesFreshness: "on_request", ratesAsOf: null, priceRange: null, capacity: null },
  rates: { status: "on_request", asOf: null, items: [] },
  facilities: [],
  parentGroup: null,
  access,
  food,
  totalEventSpaceSqm: 2_000,
  totalEventSpaceSqft: null,
  venues: [],
  rooms: [],
  gallery: [],
  videos: [],
  references: [],
};

describe("hotelDetailView (GET /hotels/:id)", () => {
  it("accepts the detail, empty or with a venue, a room and a photo of the room", () => {
    expect(hotelDetailView.safeParse(detail).success).toBe(true);
    const photo = {
      id: ID,
      kind: "image",
      caption: null,
      purpose: "room",
      subjectId: room.id,
      thumbnailUrl: "https://example.com/t",
      mediumUrl: "https://example.com/m",
      webUrl: "https://example.com/w",
    };
    const full = { ...detail, venues: [venue], rooms: [room], gallery: [photo] };
    expect(hotelDetailView.safeParse(full).success).toBe(true);
  });

  it("requires the venues, rooms, access and food (absent is not the same as empty)", () => {
    for (const key of ["venues", "rooms", "access", "food", "facilities"] as const) {
      const { [key]: _gone, ...without } = detail;
      expect(hotelDetailView.safeParse(without).success).toBe(false);
    }
  });

  it.each([
    ["minNights", 2],
    ["weddingBuyoutPolicy", "required"],
    ["bookingNotes", "x"],
    ["nameAliases", ["x"]],
    ["latitude", 24.5],
    ["internalNotes", "x"],
  ])("never carries the internal field %s (decision 12; security.md)", (key, value) => {
    expect(hotelDetailView.safeParse({ ...detail, [key]: value }).success).toBe(false);
  });

  it("is strict over each venue, room, access and food, and is not a hotelView", () => {
    const leak = { internalNotes: "x" };
    expect(hotelVenueClientView.safeParse({ ...venue, ...leak }).success).toBe(false);
    expect(hotelRoomClientView.safeParse({ ...room, costPerNight: 1 }).success).toBe(false);
    expect(hotelAccessClientView.safeParse({ ...access, latitude: 1 }).success).toBe(false);
    expect(hotelFoodClientView.safeParse({ ...food, ...leak }).success).toBe(false);
    expect(hotelView.safeParse(detail).success).toBe(false);
  });
});

describe("the client venue and room views (Slice 12)", () => {
  it("carry the setting, both units, dimensions, layouts and notes, and the room's kind and beds", () => {
    expect(hotelVenueClientView.safeParse(venue).success).toBe(true);
    expect(hotelRoomClientView.safeParse(room).success).toBe(true);
  });

  it("refuse a venue with no setting, and a layout with an extra key", () => {
    const { setting: _setting, ...noSetting } = venue;
    expect(hotelVenueClientView.safeParse(noSetting).success).toBe(false);
    const layout = { layout: "U", max: 40, note: "x" };
    expect(hotelVenueClientView.safeParse({ ...venue, otherLayouts: [layout] }).success).toBe(
      false,
    );
  });
});

describe("mediaGalleryItem", () => {
  it("names what the photo shows and its row, both nullable", () => {
    const links = { thumbnailUrl: "t", mediumUrl: "m", webUrl: "w" };
    const item = { id: ID, kind: "image", caption: null, ...links };
    expect(mediaGalleryItem.safeParse({ ...item, purpose: null, subjectId: null }).success).toBe(
      true,
    );
    expect(mediaGalleryItem.safeParse(item).success).toBe(false);
    const wrong = { ...item, purpose: "kitchen", subjectId: null };
    expect(mediaGalleryItem.safeParse(wrong).success).toBe(false);
  });
});
