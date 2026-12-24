import {
  capitalised,
  countWord,
  figureText,
  mostVenueGuests,
  type ClientRateItemView,
  type HotelDetailView,
  type HotelRateItemType,
  type HotelRatesView,
  type HotelVenueClientView,
} from "@ampm/core";
import { formatMoney } from "@ampm/ui";

import { accessLines, foodFacts, publishedArea, venueDetailLines } from "./hotel-detail.format";
import {
  externalHttpUrl,
  facilitiesLine,
  galleryImages,
  hasRateAmounts,
  hotelMapUrl,
  hotelStreetViewUrl,
  percentLabel,
  priceRangeUnit,
  rateAmounts,
  roomsLabel,
  venueCapacities,
  venueKindLine,
} from "./hotels.format";

/*
 * What the hotel page says (App-Hotel, Portal-Hotel): its tabs, whether the guests fit, its venues, its
 * rates and its kitchen, from what the API sent. No fetching, no rules.
 */

/** The hotel page's tabs. */
export type HotelSection =
  "costs" | "venues" | "rooms" | "menus" | "map" | "about" | "photos" | "videos" | "weddings";

export interface HotelSectionTab {
  readonly value: HotelSection;
  readonly label: string;
}

/** A phone opens on what the hotel costs; at a desk the costs stand beside the tabs, so venues lead. */
const TAB_ORDER: Readonly<Record<"phone" | "desk", readonly HotelSection[]>> = {
  phone: ["costs", "venues", "rooms", "menus", "map", "about", "photos", "videos", "weddings"],
  desk: ["venues", "rooms", "costs", "menus", "map", "about", "photos", "videos", "weddings"],
};

const TAB_LABEL: Readonly<Record<HotelSection, string>> = {
  costs: "Costs",
  venues: "Venues",
  rooms: "Rooms",
  menus: "Menus",
  map: "Map",
  about: "About",
  photos: "Photos",
  videos: "Videos",
  weddings: "Weddings",
};

/**
 * Whether there is anywhere to point the client: an address, how to get there, a safe website link, a
 * map link or a Street View link.
 */
export function hasHotelLocation(hotel: HotelDetailView): boolean {
  return Boolean(
    hotel.address ||
    accessLines(hotel.access).length > 0 ||
    externalHttpUrl(hotel.website) ||
    hotelMapUrl(hotel) ||
    hotelStreetViewUrl(hotel),
  );
}

/** Whether a tab has anything behind it. The costs always do: on request is an answer too. */
const HAS_SECTION: Readonly<Record<HotelSection, (hotel: HotelDetailView) => boolean>> = {
  costs: () => true,
  venues: (hotel) => hotel.venues.length > 0,
  rooms: (hotel) => hotel.rooms.length > 0,
  menus: (hotel) => kitchenLines(hotel).length > 0,
  map: hasHotelLocation,
  about: (hotel) => Boolean(hotel.description || hotel.parentGroup || hotel.facilities.length > 0),
  photos: (hotel) => galleryImages(hotel).length > 0,
  videos: (hotel) => hotel.videos.length > 0,
  weddings: (hotel) => hotel.references.length > 0,
};

/** The page's tabs, only for what the API sent, in the order of a phone or a desk. */
export function hotelTabs(hotel: HotelDetailView, layout: "phone" | "desk"): HotelSectionTab[] {
  return TAB_ORDER[layout]
    .filter((section) => HAS_SECTION[section](hotel))
    .map((value) => ({
      value,
      // At a desk the card beside the tabs is the short of it, and the tab holds every rate.
      label: value === "costs" && layout === "desk" ? "Rates" : TAB_LABEL[value],
    }));
}

/**
 * The tab a layout opens from the client's pick, which the screen holds above the phone and desk pages
 * so it survives the window crossing 1024: the pick when this layout has that tab, else its first.
 */
export function openSection(
  tabs: readonly HotelSectionTab[],
  picked: HotelSection | undefined,
): HotelSection {
  return tabs.find((tab) => tab.value === picked)?.value ?? tabs[0]?.value ?? "costs";
}

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

/**
 * What the button over the pictures says: "48 photos, 3 videos" on a phone, "All 48 photos and 3 videos"
 * at a desk; null when the hotel has neither.
 */
export function picturesLabel(hotel: HotelDetailView, layout: "phone" | "desk"): string | null {
  const photos = galleryImages(hotel).length;
  const videos = hotel.videos.length;
  if (photos + videos === 0) return null;
  const counts = [
    photos ? plural(photos, "photo") : null,
    videos ? plural(videos, "video") : null,
  ].filter(Boolean);
  if (layout === "phone") return counts.join(", ");
  return photos + videos > 1 ? `All ${counts.join(" and ")}` : counts.join("");
}

/** "80 rooms and four venues on site.", a sentence of its own, from what the hotel gave; "" when it gave neither. */
function onSite(hotel: HotelDetailView): string {
  const venues = hotel.venues.length;
  const parts = [
    hotel.totalRooms === null ? null : roomsLabel(hotel.totalRooms),
    venues > 0 ? `${countWord(venues)} venue${venues === 1 ? "" : "s"}` : null,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? capitalised(`${parts.join(" and ")} on site.`) : "";
}

export interface HotelFit {
  readonly text: string;
  /** Null while nobody has said how many are coming, or the hotel has not said how many it holds. */
  readonly fits: boolean | null;
}

/**
 * Whether everyone fits, in a sentence, and the hotel's size: "Holds 420, so your 300 fit. 80 rooms and
 * four venues on site." Null when the hotel has told AMPM none of it.
 */
export function hotelFit(hotel: HotelDetailView, guests: number | null): HotelFit | null {
  const holds = hotel.summary.capacity?.max ?? null;
  const site = onSite(hotel);
  if (holds === null) {
    return site ? { text: site, fits: null } : null;
  }
  if (guests === null)
    return { text: `Holds ${figureText(holds)} guests. ${site}`.trim(), fits: null };
  const fits = holds >= guests;
  const answer = fits
    ? `Holds ${figureText(holds)}, so your ${figureText(guests)} fit.`
    : `Holds ${figureText(holds)}, too few for your ${figureText(guests)}.`;
  return { text: `${answer} ${site}`.trim(), fits };
}

export interface VenueHold {
  /** The most guests the venue takes, seated or standing, else in rows; null when it has not said. */
  readonly count: number | null;
  /** That number against the hotel's largest venue, from 0 to 1. */
  readonly share: number;
  /** Null as well for a venue that gave only its rows of chairs, which say nothing of a wedding. */
  readonly fits: boolean | null;
}

/** The same count as the hotel's own "Holds 420", else its theatre rows, so the page agrees with itself. */
const shownCount = (venue: HotelVenueClientView) => mostVenueGuests(venue) ?? venue.capacityTheatre;

/** How many a venue takes, against the hotel's largest and against the guests who are coming. */
export function venueHold(
  venue: HotelVenueClientView,
  venues: readonly HotelVenueClientView[],
  guests: number | null,
): VenueHold {
  const holds = mostVenueGuests(venue);
  const count = shownCount(venue);
  const largest = Math.max(1, ...venues.map((other) => shownCount(other) ?? 0));
  return {
    count,
    share: (count ?? 0) / largest,
    fits: holds === null || guests === null ? null : holds >= guests,
  };
}

/** A venue's floor area for the table, whose narrow column would otherwise leave "m²)" on a line alone. */
export function venueAreaCell(venue: HotelVenueClientView): string {
  const area = publishedArea(venue.areaSqm, venue.areaSqft);
  return area === null ? "Not given" : area.replace(" m²", "\u00A0m²");
}

/** The line under a venue's bar: "Ballroom, indoor, takes all 300", "Terrace, outdoor, for a smaller function". */
export function venueNote(
  venue: HotelVenueClientView,
  fits: boolean | null,
  guests: number | null,
): string {
  const kind = venueKindLine(venue);
  if (fits === null || guests === null) return kind;
  return fits ? `${kind}, takes all ${figureText(guests)}` : `${kind}, for a smaller function`;
}

/** Everything else the hotel said about a venue, a line each; its floor area only where no column has it. */
export function venueMoreLines(
  venue: HotelVenueClientView,
  { withArea }: { readonly withArea: boolean },
): string[] {
  const area = withArea ? publishedArea(venue.areaSqm, venue.areaSqft) : null;
  return [
    venue.description,
    venueCapacities(venue),
    area ? `Floor area ${area}` : null,
    ...venueDetailLines(venue),
    facilitiesLine(venue.facilities),
  ].filter((line): line is string => Boolean(line));
}

const RATE_LINE: Readonly<Record<HotelRateItemType, string>> = {
  room_rate: "Room",
  venue_rental: "Venue rent",
  per_plate_veg: "Veg plate",
  per_plate_non_veg: "Non-veg plate",
  wedding_package: "Wedding package",
  beverage_package: "Drinks package",
  service_charge: "Service charge",
  tax: "Taxes",
  other: "Other",
};

/** A rate's line, with what the amount is for: "Room, a night", "Veg plate", "Venue rent, an event". */
export function rateLine(item: ClientRateItemView): string {
  const name = RATE_LINE[item.itemType];
  const saysItsUnit = item.unit === "percent" || item.itemType.startsWith("per_plate");
  return saysItsUnit ? name : `${name}, ${priceRangeUnit(item.unit)}`;
}

/** Under the headline price: "a room, a night", "wedding package, an event". */
export function headlineUnit(item: ClientRateItemView): string {
  const unit = priceRangeUnit(item.unit);
  return item.itemType === "room_rate"
    ? `a room, ${unit}`
    : `${RATE_LINE[item.itemType].toLowerCase()}, ${unit}`;
}

const PLATES: readonly HotelRateItemType[] = ["per_plate_veg", "per_plate_non_veg"];

/** "Veg, ₹3,200–3,800 a plate." for each plate the hotel prices. */
function plateLines(hotel: HotelDetailView): string[] {
  if (!hasRateAmounts(hotel.rates)) return [];
  return hotel.rates.items
    .filter((item) => PLATES.includes(item.itemType))
    .map((item) => {
      const { amount, amountMax } = rateAmounts(item);
      const price =
        item.unit === "percent" ? percentLabel(item) : formatMoney(amount, amountMax).text;
      const who = item.itemType === "per_plate_veg" ? "Veg" : "Non-veg";
      return [`${who}, ${price} ${priceRangeUnit(item.unit)}`, item.inclusions]
        .filter(Boolean)
        .join(": ");
    });
}

/** What the kitchen cooks, how, and what a plate costs, a line each; empty when the hotel has not said. */
export function kitchenLines(hotel: HotelDetailView): string[] {
  const facts = foodFacts(hotel.food);
  return [...(facts.length > 0 ? [`${facts.join(". ")}.`] : []), ...plateLines(hotel)];
}

/** How many rates stand in the card beside the hotel at a desk; its Rates tab has them all. */
const SIDE_RATES = 5;

/** The rates for that card: the rooms, the venues and the charges; the plates stand with the kitchen. */
export function sideRates(rates: HotelRatesView): ClientRateItemView[] {
  return rates.items.filter((item) => !PLATES.includes(item.itemType)).slice(0, SIDE_RATES);
}
