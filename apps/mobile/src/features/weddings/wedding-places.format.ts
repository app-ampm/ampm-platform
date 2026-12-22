import type { ExternalVenue, WeddingHotel, WeddingHotelRole } from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

/*
 * The words of a wedding's Hotels tab (TW-33, D-311): what a hotel is to the wedding, and what a change of
 * that brings with it. No fetching.
 */

const ROLES: Readonly<Record<WeddingHotelRole, { label: string; what: string }>> = {
  primary: { label: "Main hotel", what: "Where the family stays and most of it happens" },
  overflow: { label: "Extra rooms", what: "For guests the main hotel has no room for" },
  venue_only: { label: "Venue only", what: "For its lawns or halls, not its rooms" },
};

/** What a hotel is to the wedding, as its chip reads. */
export const hotelRoleLabel = (role: WeddingHotelRole): string => ROLES[role].label;

/** The three things a hotel can be, each with what it means. */
export const HOTEL_ROLE_OPTIONS: readonly SelectOption<WeddingHotelRole>[] = (
  Object.keys(ROLES) as WeddingHotelRole[]
).map((value) => ({ value, label: ROLES[value].label, description: ROLES[value].what }));

export const mainHotel = (hotels: readonly WeddingHotel[]): WeddingHotel | undefined =>
  hotels.find(({ role }) => role === "primary");

/** What a hotel being added most likely is: the main one while there is none, then extra rooms. */
export const likelyRole = (hotels: readonly WeddingHotel[]): WeddingHotelRole =>
  mainHotel(hotels) ? "overflow" : "primary";

/**
 * What choosing a role does to the wedding's main hotel, said before it is saved; undefined when it does
 * nothing. `place` is the hotel being changed, left out for one being added.
 *
 * @example
 * roleNote("primary", [pavilion]); // "It takes over from The Lake Pavilion, which stays on for extra rooms."
 */
export function roleNote(
  role: WeddingHotelRole,
  hotels: readonly WeddingHotel[],
  place?: WeddingHotel,
): string | undefined {
  const main = mainHotel(hotels);
  if (!main) return undefined;
  if (role === "primary" && main.id !== place?.id) {
    return `It takes over from ${main.hotel.name}, which stays on for extra rooms.`;
  }
  return role !== "primary" && main.id === place?.id
    ? "The wedding then has no main hotel."
    : undefined;
}

/** "Holds 400": how many people a venue takes. */
export const holdsWords = (capacity: number): string => `Holds ${capacity.toLocaleString("en-IN")}`;

/** Under a venue's name: "Ghat Road, Udaipur. Holds 400"; undefined while neither is known. */
export function venueLine({ address, capacity }: ExternalVenue): string | undefined {
  const known = [address, capacity === null ? null : holdsWords(capacity)].filter(Boolean);
  return known.length > 0 ? known.join(". ") : undefined;
}
