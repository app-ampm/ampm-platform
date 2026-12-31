import {
  capitalised,
  countWord,
  starsLabel,
  type HotelDetailView,
  type MediaGalleryItem,
} from "@ampm/core";

import { journeys, whereLines } from "./hotel-practical.format";
import {
  destinationLabel,
  externalHttpUrl,
  galleryImages,
  hotelMapUrl,
  hotelStreetViewUrl,
  roomsLabel,
} from "./hotels.format";

/*
 * What the hotel page is made of (AHotel): its parts, the line under its name and which picture stands where, from what
 * the API sent. No fetching, no rules.
 */

/** The parts the page's own links go to. */
export type HotelPart = "overview" | "venues" | "rooms" | "practical" | "weddings";

export interface HotelPartLink {
  readonly part: HotelPart;
  readonly label: string;
}

/**
 * Whether there is anywhere to point the client: an address, how to get there, a safe website link, a
 * map link or a Street View link.
 */
export function hasHotelLocation(hotel: HotelDetailView): boolean {
  return Boolean(
    journeys(hotel.access).length > 0 ||
    whereLines(hotel.address, hotel.access).length > 0 ||
    externalHttpUrl(hotel.website) ||
    hotelMapUrl(hotel) ||
    hotelStreetViewUrl(hotel),
  );
}

/** The links over the page, only for the parts this hotel has; `practical` says whether the ivory band holds anything. */
export function hotelPartLinks(hotel: HotelDetailView, hasPractical: boolean): HotelPartLink[] {
  const links: (HotelPartLink | null)[] = [
    { part: "overview", label: "Overview" },
    hotel.venues.length > 0 ? { part: "venues", label: "Venues" } : null,
    hotel.rooms.length > 0 ? { part: "rooms", label: "Rooms" } : null,
    hasPractical
      ? { part: "practical", label: hasHotelLocation(hotel) ? "Getting there" : "At the hotel" }
      : null,
    hotel.references.length > 0 ? { part: "weddings", label: "Past weddings" } : null,
  ];
  return links.filter((link): link is HotelPartLink => link !== null);
}

/** "84 rooms and four venues.", a sentence of its own, from what the hotel gave; "" when it gave neither. */
function onSite(hotel: HotelDetailView): string {
  const venues = hotel.venues.length;
  const parts = [
    hotel.totalRooms === null ? null : roomsLabel(hotel.totalRooms),
    venues > 0 ? `${countWord(venues)} venue${venues === 1 ? "" : "s"}` : null,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? capitalised(`${parts.join(" and ")}.`) : "";
}

/** Under its name: "5-star hotel in Udaipur, Rajasthan. 84 rooms and four venues." */
export function hotelLine(hotel: HotelDetailView): string {
  const kind = hotel.starCategory ? `${starsLabel(hotel.starCategory)} hotel` : "Hotel";
  return `${kind} in ${destinationLabel(hotel.destination)}. ${onSite(hotel)}`.trim();
}

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

/** What the button over the first picture says: "48 photos, 3 videos"; null when the hotel has neither. */
export function picturesLabel(hotel: HotelDetailView): string | null {
  const photos = galleryImages(hotel).length;
  const videos = hotel.videos.length;
  const counts = [
    photos ? plural(photos, "photo") : null,
    videos ? plural(videos, "video") : null,
  ].filter(Boolean);
  return counts.length > 0 ? counts.join(", ") : null;
}

/** What a picture shows: its caption, else the room or the venue it is of; null for one of the hotel at large. */
export function pictureName(hotel: HotelDetailView, image: MediaGalleryItem): string | null {
  const row = [...hotel.venues, ...hotel.rooms].find(({ id }) => id === image.subjectId);
  return image.caption ?? row?.name ?? null;
}

const STRIP = { least: 2, most: 3 } as const;

export interface PagePictures {
  /** Two or three across the page, after the first; none for a hotel with too few. */
  readonly strip: readonly MediaGalleryItem[];
  /** Behind the question at the page's foot. */
  readonly closing: MediaGalleryItem | null;
}

/** Which of its pictures stand further down the page; the first is at the top. Each is the hotel's own. */
export function pagePictures(hotel: HotelDetailView): PagePictures {
  const rest = galleryImages(hotel).slice(1);
  const strip = rest.slice(0, -1).slice(0, STRIP.most);
  return { strip: strip.length >= STRIP.least ? strip : [], closing: rest.at(-1) ?? null };
}
