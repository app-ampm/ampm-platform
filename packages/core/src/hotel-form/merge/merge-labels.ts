import type { HotelMergeDecision, HotelMergeVerifyGroup } from "../../schemas/hotel-form-merge";
import type { MediaPurpose } from "../../schemas/media";

/*
 * The words of the merge review (D-198; plan §4.6, TW-100): each hotel field a merge may write by the name
 * the staff hotel form gives it, each decision as the reviewer reads it, and each field group a
 * verification can cover. Shared so every screen that shows a merge says the same.
 */

/** Each field of `HOTEL_MERGE_FIELDS` by its label on the staff hotel form. */
export const HOTEL_MERGE_FIELD_LABELS: Readonly<Record<string, string>> = {
  name: "Hotel name",
  parentGroup: "Parent group",
  starCategory: "Star category",
  address: "Address",
  locality: "Locality",
  city: "City",
  state: "State",
  postalCode: "PIN code",
  mapsUrl: "Google Maps link",
  website: "Website",
  descriptionClient: "Client description",
  accessNotes: "Access notes",
  airportName: "Nearest airport",
  airportDistanceKm: "Airport distance (km)",
  airportDriveMinutes: "Airport drive (minutes)",
  railwayStationName: "Nearest railway station",
  railwayDistanceKm: "Station distance (km)",
  railwayDriveMinutes: "Station drive (minutes)",
  cityCentreDistanceKm: "City centre distance (km)",
  cityCentreDriveMinutes: "City centre drive (minutes)",
  facilities: "Facilities",
  totalRooms: "Number of rooms",
  totalEventSpace: "Total event space",
  weddingBuyoutPolicy: "Full-hotel buyout for weddings",
  minRoomsWithoutBuyout: "Minimum rooms without a buyout",
  minNights: "Minimum nights",
  parallelFunctions: "Several functions at once",
  bookingNotes: "Booking notes",
  cuisines: "Cuisines",
  isPureVegetarian: "Pure vegetarian",
  hasSeparateVegKitchen: "Separate vegetarian kitchen",
  servesAlcohol: "Alcohol served",
};

/** Each decision as the reviewer reads it on its button. */
export const HOTEL_MERGE_DECISION_LABELS: Readonly<Record<HotelMergeDecision, string>> = {
  keep: "Keep",
  take: "Use the hotel's",
  edit: "Edit",
  create: "Add as new",
  adopt: "Adopt",
  decline: "Decline",
};

/** What a hotel photo shows, as a reviewer or the Hotel team reads it (D-200). */
export const MEDIA_PURPOSE_LABELS: Readonly<Record<MediaPurpose, string>> = {
  property: "The property",
  room: "A room",
  venue: "A venue",
  dining: "Dining",
  floor_plan: "A floor plan",
  amenity: "An amenity",
  other: "Something else",
};

/** Each field group a merge can record as verified by the hotel's form. */
export const HOTEL_MERGE_VERIFY_LABELS: Readonly<Record<HotelMergeVerifyGroup, string>> = {
  profile: "The hotel's profile",
  rooms: "Its rooms",
  venues: "Its venues",
  contacts: "Its contacts",
  policies: "Its booking terms",
};

/**
 * A field's label, or its column name when it has none (a field added before its label).
 *
 * @example
 * hotelMergeFieldLabel("postalCode"); // "PIN code"
 */
export function hotelMergeFieldLabel(field: string): string {
  return HOTEL_MERGE_FIELD_LABELS[field] ?? field;
}
