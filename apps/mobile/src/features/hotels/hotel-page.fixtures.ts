import type {
  ClientRateItemView,
  HotelRatesView,
  HotelRoomClientView,
  HotelVenueClientView,
  MediaGalleryItem,
  MediaVideoItem,
  WeddingReferenceClientItem,
} from "@ampm/core";

import { PHOTO_EXTRAS, ROOM_EXTRAS, VENUE_EXTRAS } from "./hotels.test-utils";

/*
 * What a hotel's page shows in the tests: its rates, venues, rooms, pictures and earlier weddings, in the
 * exact shapes the client views carry. Synthetic data only (security.md); test-only, never bundled.
 */

export const AS_OF = "2026-11-02T06:30:00.000Z";

export const ROOM_RATE: ClientRateItemView = {
  itemType: "room_rate",
  amount: { minor: 1800000, currency: "INR" },
  amountMax: { minor: 2400000, currency: "INR" },
  unit: "per_night",
  inclusions: "Breakfast for two",
};

export const VEG_PLATE: ClientRateItemView = {
  itemType: "per_plate_veg",
  amount: { minor: 320000, currency: "INR" },
  amountMax: { minor: 380000, currency: "INR" },
  unit: "per_plate",
  inclusions: null,
};

export const TAX: ClientRateItemView = {
  itemType: "tax",
  amount: { minor: 1800, currency: "INR" },
  amountMax: null,
  unit: "percent",
  inclusions: null,
};

/** Rates checked on 2 November 2026, or whenever `asOf` says. */
export function ratesOf(
  status: HotelRatesView["status"],
  items: readonly ClientRateItemView[] = [ROOM_RATE, VEG_PLATE, TAX],
  asOf: string | null = AS_OF,
): HotelRatesView {
  return { status, asOf, items: [...items] };
}

export const BALLROOM: HotelVenueClientView = {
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
  description: "A pillarless hall overlooking the lake.",
};

export const TERRACE: HotelVenueClientView = {
  ...BALLROOM,
  id: "018f0000-0000-7000-8000-000000000a02",
  name: "The Lake Terrace",
  venueType: "terrace",
  setting: "outdoor",
  isIndoor: false,
  areaSqm: null,
  capacityBanquet: null,
  capacityTheatre: null,
  capacityReception: 180,
  facilities: null,
  description: null,
};

export const SUITE: HotelRoomClientView = {
  id: "018f0000-0000-7000-8000-000000000b01",
  name: "Lake-View Suite",
  ...ROOM_EXTRAS,
  roomCount: 24,
  maxOccupancy: 3,
  sizeSqm: 65,
  facilities: ["Balcony", "Mini-bar"],
  description: "Corner suites facing Lake Pichola.",
};

/** A photo of the hotel; its id ends in this digit. */
export function photoOf(digit: string, caption: string | null = null): MediaGalleryItem {
  return {
    id: `018f0000-0000-7000-8000-0000000000f${digit}`,
    kind: "image",
    ...PHOTO_EXTRAS,
    caption,
    thumbnailUrl: "https://media.test/thumb.jpg",
    mediumUrl: "https://media.test/medium.jpg",
    webUrl: "https://media.test/web.jpg",
  };
}

/** A video of the hotel; its id ends in this digit. */
export function videoOf(digit: string, caption: string | null = null): MediaVideoItem {
  return {
    id: `018f0000-0000-7000-8000-0000000000e${digit}`,
    caption,
    url: `/media/blob?key=v${digit}`,
  };
}

export const REFERENCE: WeddingReferenceClientItem = {
  id: "018f0000-0000-7000-8000-0000000000d1",
  eventYear: 2025,
  guestCount: 320,
  descriptionClient: "A three-day lakeside wedding.",
};
