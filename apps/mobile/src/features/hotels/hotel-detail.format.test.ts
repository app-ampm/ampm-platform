import type { HotelRoomClientView, HotelVenueClientView, MediaGalleryItem } from "@ampm/core";

import {
  accessLines,
  foodFacts,
  photoGroups,
  profileVerifiedLabel,
  roomKindLine,
  venueDetailLines,
} from "./hotel-detail.format";
import { hotelMapUrl, roomMetaLine } from "./hotels.format";
import {
  detailFixture,
  NO_ACCESS,
  NO_FOOD,
  PHOTO_EXTRAS,
  ROOM_EXTRAS,
  VENUE_EXTRAS,
} from "./hotels.test-utils";

/* The client hotel page's Slice 12 text (CP-05; plan §6.2): synthetic data only. */

const ROOM: HotelRoomClientView = {
  id: "018f0000-0000-7000-8000-000000000b01",
  name: "Synthetic Cottage",
  ...ROOM_EXTRAS,
  roomCount: 8,
  maxOccupancy: 3,
  sizeSqm: 45,
  facilities: null,
  description: null,
};

const VENUE: HotelVenueClientView = {
  id: "018f0000-0000-7000-8000-000000000a01",
  name: "Synthetic Lawn",
  venueType: "lawn",
  ...VENUE_EXTRAS,
  setting: "outdoor",
  isIndoor: false,
  areaSqm: 929,
  capacityBanquet: 400,
  capacityTheatre: null,
  capacityReception: 650,
  facilities: null,
  description: null,
};

const photo = (id: string, subjectId: string | null): MediaGalleryItem => ({
  id,
  kind: "image",
  ...PHOTO_EXTRAS,
  subjectId,
  caption: null,
  thumbnailUrl: "https://media.test/t.jpg",
  mediumUrl: "https://media.test/m.jpg",
  webUrl: "https://media.test/w.jpg",
});

describe("rooms and venues in the hotel's units", () => {
  it("counts a room category in its noun and leads with the published sq ft", () => {
    const cottage = { ...ROOM, unitType: "cottage" as const, sizeSqft: 484 };
    expect(roomMetaLine(cottage)).toBe("8 cottages, sleeps 3, 484 sq ft (45 m²)");
    expect(
      roomKindLine({ ...cottage, viewLabel: "Garden view", bedConfiguration: "Twin beds" }),
    ).toBe("Cottage, Garden view, Twin beds");
    expect(roomKindLine(ROOM)).toBe("");
  });

  it("lists a venue's dimensions, pre-function area, other layouts and notes", () => {
    const lawn = {
      ...VENUE,
      lengthM: 40,
      widthM: 25,
      prefunctionAreaSqft: 1_000,
      prefunctionAreaSqm: 93,
      otherLayouts: [{ layout: "Cluster", max: 300 }],
      capacityNotes: "600 to 650 floating",
    };
    expect(venueDetailLines(lawn)).toEqual([
      "40 × 25 m",
      "Pre-function area 1,000 sq ft (93 m²)",
      "Also seats: Cluster up to 300",
      "600 to 650 floating",
    ]);
    expect(venueDetailLines(VENUE)).toEqual([]);
  });
});

describe("getting there and food", () => {
  it("gives only the parts the hotel gave", () => {
    const access = {
      ...NO_ACCESS,
      locality: "Synthetic Ghat",
      city: "Udaipur",
      state: "Rajasthan",
      postalCode: "313001",
      airportName: "Synthetic Airport",
      airportDistanceKm: 22.5,
      airportDriveMinutes: 40,
      cityCentreDriveMinutes: 10,
    };
    expect(accessLines(access)).toEqual([
      { label: "Locality", text: "Synthetic Ghat, Udaipur, Rajasthan 313001" },
      { label: "Airport", text: "Synthetic Airport, 22.5 km, 40 min drive" },
      { label: "City centre", text: "10 min drive" },
    ]);
    expect(accessLines(NO_ACCESS)).toEqual([]);
  });

  it("never reads an unanswered food question as no", () => {
    const food = {
      ...NO_FOOD,
      cuisines: ["Indian"],
      hasSeparateVegKitchen: true,
      servesAlcohol: false,
    };
    expect(foodFacts(food)).toEqual(["Indian", "Separate vegetarian kitchen", "No alcohol"]);
    expect(foodFacts({ ...NO_FOOD, isPureVegetarian: false })).toEqual([]);
  });
});

describe("the map link, the verification and the photo groups", () => {
  it("opens the hotel's own Google Maps link first, and never a non-https one", () => {
    const mapsUrl = "https://maps.app.goo.gl/synthetic";
    const hotel = detailFixture({ access: { ...NO_ACCESS, mapsUrl } });
    expect(hotelMapUrl(hotel)).toBe(mapsUrl);
    const unsafe = detailFixture({ access: { ...NO_ACCESS, mapsUrl: "javascript:alert(1)" } });
    expect(hotelMapUrl(unsafe)).toContain("google.com/maps/search");
  });

  it("dates the verification, and says nothing when never verified", () => {
    expect(profileVerifiedLabel("2026-12-01T06:30:00.000Z")).toBe(
      "Details checked by AMPM on 1 December 2026",
    );
    expect(profileVerifiedLabel(null)).toBeNull();
  });

  it("groups photos by the room or venue they show, the hotel's own first", () => {
    const hotel = detailFixture({
      rooms: [ROOM],
      venues: [VENUE],
      gallery: [
        photo("p1", VENUE.id),
        photo("p2", null),
        photo("p3", ROOM.id),
        photo("p4", "gone"),
      ],
    });
    expect(photoGroups(hotel).map((group) => [group.title, group.images.map((i) => i.id)])).toEqual(
      [
        [hotel.name, ["p2", "p4"]],
        ["Synthetic Cottage", ["p3"]],
        ["Synthetic Lawn", ["p1"]],
      ],
    );
  });
});
