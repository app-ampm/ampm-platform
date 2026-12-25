import {
  listInWords,
  type ExternalVenue,
  type ExternalVenueContact,
  type WeddingHotel,
  type WeddingHotelContact,
  type WeddingHotelRole,
} from "@ampm/core";

import type { WeddingHotelRow } from "./wedding-hotels.repository.js";
import type { ExternalVenueRow } from "./wedding-venues.repository.js";

/** The main hotel first, then more rooms, then venues alone. */
const ROLE_ORDER: Readonly<Record<WeddingHotelRole, number>> = {
  primary: 0,
  overflow: 1,
  venue_only: 2,
};

/** Hotels in the order a wedding lists them; those in one role stay as they came, by name. */
export function mainFirst(rows: readonly WeddingHotelRow[]): WeddingHotelRow[] {
  return [...rows].sort((a, b) => ROLE_ORDER[a.hotelRole] - ROLE_ORDER[b.hotelRole]);
}

/** One of a wedding's hotels for staff; `contacts` undefined for a reader who may not see them. */
export function toWeddingHotel(
  row: WeddingHotelRow,
  contacts: readonly WeddingHotelContact[] | undefined,
): WeddingHotel {
  const { id, name, destination } = row.hotel;
  return {
    id: row.id,
    hotel: { id, name, destinationName: destination.name },
    role: row.hotelRole,
    notes: row.notes,
    ...(contacts ? { contacts: [...contacts] } : {}),
  };
}

function venueContact({
  contactName: name,
  contactPhone: phone,
}: ExternalVenueRow): ExternalVenueContact | null {
  return name === null && phone === null ? null : { name, phone };
}

/** One of a wedding's outside venues for staff; its contact only for a reader who may see it. */
export function toExternalVenue(
  row: ExternalVenueRow,
  { showContact }: { readonly showContact: boolean },
): ExternalVenue {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    capacity: row.capacity,
    notes: row.notes,
    ...(showContact ? { contact: venueContact(row) } : {}),
  };
}

/**
 * Why a hotel or a venue can't be taken off yet: the functions that are held there.
 *
 * @example
 * stillHeldAt("Lake Pavilion", ["Haldi", "Sangeet"]); // "Haldi and Sangeet are at Lake Pavilion. Move or cancel them first."
 */
export function stillHeldAt(place: string, functions: readonly string[]): string {
  const one = functions.length === 1;
  return `${listInWords(functions)} ${one ? "is" : "are"} at ${place}. Move or cancel ${one ? "it" : "them"} first.`;
}

/** The same for the rooms guests sleep in there (D-383). */
export const roomsStillOnBoard = (hotel: string, rooms: number): string =>
  `${rooms === 1 ? "A room" : `${rooms} rooms`} at ${hotel} ${rooms === 1 ? "is" : "are"} on the rooming board. Take ${rooms === 1 ? "it" : "them"} off it first.`;

/** And for those the hotel holds for the wedding (D-382). */
export const roomsStillHeldAt = (hotel: string, rooms: number): string =>
  `${hotel} holds ${rooms === 1 ? "a room" : `${rooms} rooms`} for this wedding. Give ${rooms === 1 ? "it" : "them"} back first.`;
