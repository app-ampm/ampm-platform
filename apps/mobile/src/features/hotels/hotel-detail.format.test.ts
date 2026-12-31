import type { HotelRoomClientView, HotelVenueClientView, MediaGalleryItem } from "@ampm/core";

import { photoGroups, profileVerifiedLabel, publishedArea } from "./hotel-detail.format";
import { hotelMapUrl } from "./hotels.format";
import {
  detailFixture,
  NO_ACCESS,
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

describe("publishedArea", () => {
  it("leads with the published square feet, and gives the one the hotel gave", () => {
    expect(publishedArea(250, 2691)).toBe("2,691 sq ft (250 m²)");
    expect(publishedArea(1200, null)).toBe("1,200 m²");
    expect(publishedArea(null, null)).toBeNull();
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
