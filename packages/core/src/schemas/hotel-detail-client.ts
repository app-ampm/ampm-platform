import { z } from "zod";

import { uuid } from "./common.js";
import { hotelRoomUnitType, hotelVenueSetting } from "./hotel-rooms-venues.js";
import { weddingReferenceClientItem } from "./hotel-references.js";
import { hotelRatesView, hotelVenueType, hotelView } from "./hotels.js";
import { mediaGalleryItem, mediaVideoItem } from "./media.js";

/*
 * The client hotel detail (CP-05) and the rooms and venues on it. Every field here is CLIENT in the field
 * matrix; the INTERNAL ones (booking terms, name variants, coordinates; decision 12, D-178) have no key in
 * any of these models, and each is strict, so nothing else can reach a client (security.md). Slice 12 of
 * the hotel information form adds what the catalogue gained in Slices 2 and 3: access, food, the Maps
 * link, the total event space, each room's and venue's figures in the unit the hotel published, and the
 * row each photo shows. A strict client view is a contract change: the API and the portal ship together.
 */

/** One more layout a venue seats, as the hotel gave it: its name, the most and, if given, the fewest. */
const venueLayoutClientView = z
  .object({ layout: z.string(), max: z.number().int(), min: z.number().int().optional() })
  .strict();

/** A free-text list of amenities a client sees on a venue or room (facilities_json; read-only output). */
const facilitiesClientView = z.array(z.string());

/**
 * A function/event venue a client sees on the hotel detail (CP-05 "Venues"): its kind and setting, its
 * area (in m² and, when the hotel published it, sq ft), dimensions, the three capacities and any other
 * layouts, the capacity notes, the amenities and a short note. All descriptive (CLIENT), strict.
 */
export const hotelVenueClientView = z
  .object({
    id: uuid,
    name: z.string(),
    venueType: hotelVenueType,
    setting: hotelVenueSetting,
    isIndoor: z.boolean(),
    areaSqm: z.number().int().nullable(),
    areaSqft: z.number().int().nullable(), // the hotel's own figure: shown first when present
    lengthM: z.number().nullable(),
    widthM: z.number().nullable(),
    ceilingHeightM: z.number().nullable(),
    prefunctionAreaSqm: z.number().int().nullable(),
    prefunctionAreaSqft: z.number().int().nullable(),
    capacityBanquet: z.number().int().nullable(),
    capacityTheatre: z.number().int().nullable(),
    capacityReception: z.number().int().nullable(),
    otherLayouts: z.array(venueLayoutClientView).nullable(),
    capacityNotes: z.string().nullable(),
    facilities: facilitiesClientView.nullable(),
    description: z.string().nullable(),
  })
  .strict();
export type HotelVenueClientView = z.infer<typeof hotelVenueClientView>;

/**
 * A room category a client sees on the hotel detail (CP-05 "Rooms"): its name, kind and view, the beds,
 * the number of rooms, the maximum occupancy, the size (m² and, when published, sq ft), the amenities
 * and a short note. All descriptive (CLIENT), strict.
 */
export const hotelRoomClientView = z
  .object({
    id: uuid,
    name: z.string(),
    unitType: hotelRoomUnitType.nullable(),
    viewLabel: z.string().nullable(),
    bedConfiguration: z.string().nullable(),
    roomCount: z.number().int().nullable(),
    maxOccupancy: z.number().int().nullable(),
    sizeSqm: z.number().int().nullable(),
    sizeSqft: z.number().int().nullable(), // the hotel's own figure: shown first when present
    facilities: facilitiesClientView.nullable(),
    description: z.string().nullable(),
  })
  .strict();
export type HotelRoomClientView = z.infer<typeof hotelRoomClientView>;

/**
 * How to reach the hotel (CP-05 "Getting there"): the locality, city, state and postal code, the Google
 * Maps link (https, a Google Maps host; never fetched), the nearest airport, railway station and city
 * centre with their distance and drive time, and free notes. The coordinates stay INTERNAL.
 *
 * @example
 * hotelAccessClientView.parse({ ...emptyAccess, airportName: "Synthetic Airport", airportDistanceKm: 22.5 });
 */
export const hotelAccessClientView = z
  .object({
    locality: z.string().nullable(),
    city: z.string().nullable(),
    state: z.string().nullable(),
    postalCode: z.string().nullable(),
    mapsUrl: z.string().nullable(),
    airportName: z.string().nullable(),
    airportDistanceKm: z.number().nullable(),
    airportDriveMinutes: z.number().int().nullable(),
    railwayStationName: z.string().nullable(),
    railwayDistanceKm: z.number().nullable(),
    railwayDriveMinutes: z.number().int().nullable(),
    cityCentreDistanceKm: z.number().nullable(),
    cityCentreDriveMinutes: z.number().int().nullable(),
    accessNotes: z.string().nullable(),
  })
  .strict();
export type HotelAccessClientView = z.infer<typeof hotelAccessClientView>;

/**
 * The hotel's food (CP-05 "Food"): its cuisines, and whether it is pure vegetarian, keeps a separate
 * vegetarian kitchen and serves alcohol. A null answer means the hotel has not said, never "no".
 *
 * @example
 * hotelFoodClientView.parse({ cuisines: ["Indian"], isPureVegetarian: false, hasSeparateVegKitchen: true, servesAlcohol: null });
 */
export const hotelFoodClientView = z
  .object({
    cuisines: z.array(z.string()).nullable(),
    isPureVegetarian: z.boolean().nullable(),
    hasSeparateVegKitchen: z.boolean().nullable(),
    servesAlcohol: z.boolean().nullable(),
  })
  .strict();
export type HotelFoodClientView = z.infer<typeof hotelFoodClientView>;

/**
 * The hotel detail (CP-05): the discovery card, its indicative freshness-labelled pricing, the venues and
 * room categories a planner weighs, how to get there, the food, the total event space (m², and sq ft when
 * the hotel published it), the client-visible gallery (each photo naming the room or venue it shows), and
 * the consented previous-wedding references. The card's `lastVerifiedAt` is the newest verification of
 * the hotel's profile, AMPM's own or a reviewed hotel form alike ("Verified on <date> by AMPM", decision
 * 14). `gallery` holds only the media at or below the caller's visibility level (AC-24.4), each a signed link
 * to a metadata-stripped derivative — never an object key (security.md). `references` holds only the
 * `client_visible` references whose consent is on file (GP-20). Booking terms are never here (decision 12).
 */
export const hotelDetailView = hotelView
  .extend({
    rates: hotelRatesView,
    facilities: facilitiesClientView,
    parentGroup: z.string().nullable(),
    access: hotelAccessClientView,
    food: hotelFoodClientView,
    totalEventSpaceSqm: z.number().int().nullable(),
    totalEventSpaceSqft: z.number().int().nullable(),
    venues: z.array(hotelVenueClientView),
    rooms: z.array(hotelRoomClientView),
    gallery: z.array(mediaGalleryItem),
    videos: z.array(mediaVideoItem),
    references: z.array(weddingReferenceClientItem),
  })
  .strict();
export type HotelDetailView = z.infer<typeof hotelDetailView>;
