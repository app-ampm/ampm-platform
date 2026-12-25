import { figureText, mostVenueGuests, type HotelStaffDetailView } from "@ampm/core";

/*
 * A staff hotel page (Admin-Hotel): the sections its tabs offer and the line under the hotel's name. The
 * board's Enquiries and Changes have no page and no data yet; Past weddings and Files are AMPM's own.
 */

export type HotelRecordSection = "details" | "rates" | "documents" | "media" | "references";

export interface HotelRecordTab {
  readonly value: HotelRecordSection;
  readonly label: string;
  /** The key that reads the tab's page; a tab without one shows to everyone who reaches the hotel. */
  readonly readKey?: string | undefined;
}

/**
 * The hotel's tabs in the board's order. Each but About shows only to a role that reads its page
 * (permission-matrix §5.3), so no tab leads to a page the server closes.
 */
export const HOTEL_RECORD_TABS: readonly HotelRecordTab[] = [
  { value: "details", label: "About" },
  { value: "rates", label: "Rates", readKey: "hotels.rate_cards_rate_items.read" },
  { value: "media", label: "Photos", readKey: "hotels.hotel_media_rights_status.read" },
  { value: "references", label: "Past weddings", readKey: "hotels.wedding_references.read" },
  { value: "documents", label: "Files", readKey: "hotels.hotel_documents.read" },
];

/**
 * The tabs a staff member sees: those without a read key, those whose key their access holds, and the
 * open section's own, so the strip always shows where they are (before `/me` answers too).
 *
 * @example
 * visibleHotelRecordTabs(useStaffAccess(), "rates"); // Finance: no Files tab
 */
export function visibleHotelRecordTabs(
  access: { can(key: string): boolean },
  section: HotelRecordSection,
): HotelRecordTab[] {
  return HOTEL_RECORD_TABS.filter(
    (tab) => !tab.readKey || tab.value === section || access.can(tab.readKey),
  );
}

/** The section a tab's value names, or undefined for anything else. */
export function hotelRecordSection(value: string): HotelRecordSection | undefined {
  return HOTEL_RECORD_TABS.find((tab) => tab.value === value)?.value;
}

/** The route of each section; the photos are the record's own page. */
export const HOTEL_RECORD_PATHNAME = {
  details: "/hotels-admin/[hotelId]/details",
  rates: "/hotels-admin/[hotelId]/rates",
  documents: "/hotels-admin/[hotelId]/documents",
  media: "/hotels-admin/[hotelId]",
  references: "/hotels-admin/[hotelId]/references",
} as const satisfies Record<HotelRecordSection, string>;

/** A hotel's own page for the team, open on its details. */
export function hotelDetailsHref(hotelId: string) {
  return { pathname: HOTEL_RECORD_PATHNAME.details, params: { hotelId } } as const;
}

/** The most guests any of the hotel's venues takes, as clients read it; null when no venue says. */
export function hotelGuests(venues: HotelStaffDetailView["venues"]): number | null {
  const counts = venues.flatMap((venue) => mostVenueGuests(venue) ?? []);
  return counts.length === 0 ? null : Math.max(...counts);
}

/**
 * The line under the hotel's name: where it is, then its rooms and the most guests it holds.
 *
 * @example
 * hotelRecordFacts(hotel); // "Lake Pichola, Udaipur. 80 rooms, holds 420."
 */
export function hotelRecordFacts(hotel: HotelStaffDetailView): string {
  const place = [hotel.locality, hotel.destination.name].filter(Boolean).join(", ");
  const guests = hotelGuests(hotel.venues);
  const size = [
    hotel.totalRooms === null
      ? null
      : `${figureText(hotel.totalRooms)} ${hotel.totalRooms === 1 ? "room" : "rooms"}`,
    guests === null ? null : `holds ${figureText(guests)}`,
  ]
    .filter(Boolean)
    .join(", ");
  return size ? `${place}. ${size.charAt(0).toUpperCase()}${size.slice(1)}.` : place;
}
