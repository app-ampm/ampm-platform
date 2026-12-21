import {
  capitalised,
  clientAmount,
  figureText,
  roomUnitsText,
  type ClientAmount,
  type ClientRateItemView,
  type HotelCapacityRange,
  type HotelDestinationView,
  type HotelDetailView,
  type HotelListQuery,
  type HotelPriceRange,
  type HotelRateItemType,
  type HotelRateItemUnit,
  type HotelRatesView,
  type HotelRoomClientView,
  type HotelVenueClientView,
  type HotelVenueType,
  type HotelView,
  isGoogleMapsUrl,
} from "@ampm/core";

import { publishedArea, venueSettingText } from "./hotel-detail.format";

/**
 * The client-set discovery filters beyond destination and name (feature 9.4, CP-04), and the order of
 * the results (W5 slice 5b).
 */
export type HotelFilters = Pick<
  HotelListQuery,
  | "star"
  | "minRooms"
  | "minGuestCapacity"
  | "verifiedRatesOnly"
  | "venueSetting"
  | "savedOnly"
  | "sort"
>;

/** How many discovery filters are active (the order is not one) — drives the clear-filters affordance and the empty-state hint. */
export function activeFilterCount(filters: HotelFilters): number {
  return (
    (filters.star ? 1 : 0) +
    (filters.minRooms ? 1 : 0) +
    (filters.minGuestCapacity ? 1 : 0) +
    (filters.verifiedRatesOnly ? 1 : 0) +
    (filters.venueSetting ? 1 : 0) +
    (filters.savedOnly ? 1 : 0)
  );
}

/**
 * The compare route's `ids` query to a list (CP-06). Expo-router hands a repeated key back as an array and
 * a single one as a string, so both are normalised before splitting; the screen and hook apply the 2–4 bound.
 */
export function parseCompareIds(ids: string | string[] | undefined): string[] {
  const joined = Array.isArray(ids) ? ids.join(",") : (ids ?? "");
  return joined
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

/** Where a hotel sits, as one line: "Udaipur, Rajasthan". */
export function destinationLabel(destination: HotelDestinationView): string {
  return [destination.name, destination.state].filter(Boolean).join(", ");
}

/** "84 rooms". */
export function roomsLabel(rooms: number): string {
  return rooms === 1 ? "1 room" : `${rooms} rooms`;
}

/** The star category as its chip reads it: "5-star". */
export function starLabel(starCategory: string): string {
  return `${starCategory}-star`;
}

/** "14 hotels", or "50+ hotels" when the page stops before the end of the list. */
export function hotelCountLabel(count: number, hasMore: boolean): string {
  if (hasMore) return `${count}+ hotels`;
  return count === 1 ? "1 hotel" : `${count} hotels`;
}

/**
 * What the search says to an account without hotel discovery (a client who has not paid yet, or one
 * whose subscription lapsed), and when the server refuses a search with its 404 (denial equals
 * absence): the same words, so a refusal never reads as a fault to retry.
 */
export const DISCOVERY_CLOSED = {
  icon: "lock",
  title: "Subscribe to unlock hotel discovery",
  description: "Hotel discovery opens once your plan is active.",
} as const;

/** The saved hotels of a client whose plan does not open them. */
export const SAVED_CLOSED = {
  title: "Save hotels once you have a plan",
  description: "Your plan opens every hotel. The ones you like then wait for you here.",
} as const;

/** The search's sign-in prompt, whether `/me` or the search itself finds the session gone. */
export const DISCOVERY_SIGN_IN = { title: "Sign in to browse hotels" } as const;

const RATE_ITEM_LABEL: Readonly<Record<HotelRateItemType, string>> = {
  room_rate: "Room",
  venue_rental: "Venue rental",
  per_plate_veg: "Per plate, veg",
  per_plate_non_veg: "Per plate, non-veg",
  wedding_package: "Wedding package",
  beverage_package: "Beverage package",
  service_charge: "Service charge",
  tax: "Taxes",
  other: "Other",
};

const RATE_UNIT_LABEL: Readonly<Record<HotelRateItemUnit, string>> = {
  per_night: "per night",
  per_plate: "per plate",
  per_event: "per event",
  percent: "on the total",
};

export function rateItemLabel(type: HotelRateItemType): string {
  return RATE_ITEM_LABEL[type];
}

export function rateUnitLabel(unit: HotelRateItemUnit): string {
  return RATE_UNIT_LABEL[unit];
}

/** A rate item's amounts as client amounts, the only kind MoneyText takes. */
export function rateAmounts(item: ClientRateItemView): {
  readonly amount: ClientAmount;
  readonly amountMax: ClientAmount | null;
} {
  return {
    amount: clientAmount(item.amount.minor, item.amount.currency),
    amountMax: item.amountMax ? clientAmount(item.amountMax.minor, item.amountMax.currency) : null,
  };
}

// A percentage item ("18%", "18–20%"; its amounts hold the percentage in hundredths) reads as the staff
// Rate cards tab reads it: one label, core's.
export { ratePercentLabel as percentLabel } from "@ampm/core";

/** Whether the rates carry amounts: verified or stale items (on request never shows amounts, AC-04). */
export function hasRateAmounts(rates: HotelRatesView): boolean {
  return rates.status !== "on_request" && rates.items.length > 0;
}

/** The card's indicative price range as the two client amounts MoneyText renders (B11). */
export function priceRangeAmounts(range: HotelPriceRange): {
  readonly amount: ClientAmount;
  readonly amountMax: ClientAmount;
} {
  return {
    amount: clientAmount(range.min.minor, range.min.currency),
    amountMax: clientAmount(range.max.minor, range.max.currency),
  };
}

const PRICE_UNIT: Readonly<Record<HotelRateItemUnit, string>> = {
  per_night: "a night",
  per_plate: "a plate",
  per_event: "an event",
  percent: "on the total",
};

/** The unit a card's price range is quoted in, as people say it: "a night", "a plate". */
export function priceRangeUnit(unit: HotelRateItemUnit): string {
  return PRICE_UNIT[unit];
}

/** How many guests the hotel's largest venue takes: "Holds 420"; null when it has not said. */
export function holdsLabel(capacity: HotelCapacityRange | null): string | null {
  return capacity ? `Holds ${figureText(capacity.max)}` : null;
}

const HEADLINE_TYPES: readonly HotelRateItemType[] = ["room_rate", "wedding_package"];

/** The sticky footer's one price: the room rate, else the wedding package, else the first amount. */
export function headlineRate(rates: HotelRatesView): ClientRateItemView | null {
  if (!hasRateAmounts(rates)) return null;
  const priced = rates.items.filter((item) => item.unit !== "percent");
  for (const type of HEADLINE_TYPES) {
    const match = priced.find((item) => item.itemType === type);
    if (match) return match;
  }
  return priced[0] ?? null;
}

const VENUE_TYPE_LABEL: Readonly<Record<HotelVenueType, string>> = {
  ballroom: "Ballroom",
  lawn: "Lawn",
  poolside: "Poolside",
  rooftop: "Rooftop",
  courtyard: "Courtyard",
  beach: "Beach",
  other: "Venue",
  terrace: "Terrace",
  garden: "Garden",
  amphitheatre: "Amphitheatre",
  meeting_room: "Meeting room",
  lounge: "Lounge",
};

export function venueTypeLabel(type: HotelVenueType): string {
  return VENUE_TYPE_LABEL[type];
}

/** A venue's type and setting as one line: "Ballroom, indoor", "Terrace, covered or semi-open". */
export function venueKindLine(venue: HotelVenueClientView): string {
  return `${venueTypeLabel(venue.venueType)}, ${venueSettingText(venue).toLowerCase()}`;
}

/** How a venue seats people, most-used first: "Banquet 500, reception 900"; "" when it has not said. */
export function venueCapacities(venue: HotelVenueClientView): string {
  return capitalised(
    [
      venue.capacityBanquet === null ? null : `banquet ${figureText(venue.capacityBanquet)}`,
      venue.capacityReception === null ? null : `reception ${figureText(venue.capacityReception)}`,
      venue.capacityTheatre === null ? null : `theatre ${figureText(venue.capacityTheatre)}`,
    ]
      .filter(Boolean)
      .join(", "),
  );
}

/**
 * A room category's size line: "40 rooms, sleeps 3, 484 sq ft (45 m²)", the count in its unit type's
 * noun ("4 villas") and the size in the unit the hotel published first (only the known parts; "" when none).
 */
export function roomMetaLine(room: HotelRoomClientView): string {
  return capitalised(
    [
      roomUnitsText(room.roomCount, room.unitType),
      room.maxOccupancy === null ? null : `sleeps ${room.maxOccupancy}`,
      publishedArea(room.sizeSqm, room.sizeSqft),
    ]
      .filter(Boolean)
      .join(", "),
  );
}

/** A facilities list as one line, or null when there are none: "Wi-Fi, Parking, Spa". */
export function facilitiesLine(facilities: readonly string[] | null): string | null {
  if (!facilities || facilities.length === 0) return null;
  return facilities.join(", ");
}

/** Google's cross-platform Maps URL: opens the Maps app when it is installed, the browser otherwise. */
const MAPS_SEARCH_URL = "https://www.google.com/maps/search/?api=1&query=";

/**
 * Where to open a hotel on a map (B13 / CP-05): its own Google Maps link when it has one (Slice 12), else
 * a search for its name and address. Null when it has neither, so the caller can omit the action. A map is
 * a link out, not a picture (D-248): no provider key, and the client view carries no latitude/longitude.
 */
export function hotelMapUrl(
  hotel: Pick<HotelView, "name" | "address"> & {
    readonly access?: { readonly mapsUrl: string | null };
  },
): string | null {
  const mapsUrl = hotel.access?.mapsUrl?.trim();
  if (mapsUrl && /^https:\/\//i.test(mapsUrl)) return mapsUrl;
  const address = hotel.address?.trim();
  if (!address) return null;
  return MAPS_SEARCH_URL + encodeURIComponent(`${hotel.name}, ${address}`);
}

/**
 * The hotel's Street View link (Q9, D-248), when staff gave one that is a Google Maps link; null
 * otherwise, whatever an older record holds.
 */
export function hotelStreetViewUrl(hotel: Pick<HotelView, "streetViewRef">): string | null {
  const link = hotel.streetViewRef?.trim();
  return link && isGoogleMapsUrl(link) ? link : null;
}

/**
 * A URL safe to hand to the system browser from a client screen: the value only when it is an http(s)
 * URL, else null. A hotel website is URL-validated on write but NOT scheme-restricted, so a javascript:,
 * data:, tel: or app-scheme value (admin- or import-sourced) must never reach Linking.openURL — drop it.
 */
export function externalHttpUrl(value: string | null): string | null {
  const url = value?.trim();
  return url && /^https?:\/\//i.test(url) ? url : null;
}

/** The pictures a client can open: images only (a video has no web derivative to show, AC-24.1). */
export function galleryImages(hotel: HotelDetailView): HotelDetailView["gallery"] {
  return hotel.gallery.filter((item) => item.kind === "image");
}
