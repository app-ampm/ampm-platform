import {
  venueSettingOf,
  type HotelAccessClientView,
  type HotelFoodClientView,
  type HotelRoomClientView,
  type HotelVenueClientView,
} from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { toStringList } from "./hotel-string-lists.js";
import { toVenueLayouts } from "./hotel-venue-layouts.js";
import type { HotelDetailRow } from "./hotels.repository.js";

/*
 * The client hotel detail's rooms, venues, access and food (CP-05; Slice 12). Each return type is the
 * strict @ampm/core client view, so TypeScript rejects any field outside the CLIENT class; the
 * repository selects nothing else either (security.md). A Prisma Decimal becomes a number, and a JSON
 * list column is narrowed without an `as` cast.
 */

type DetailVenue = HotelDetailRow["venues"][number];
type DetailRoom = HotelDetailRow["rooms"][number];
/** The hotel columns the access reads. */
export type AccessRow = Pick<HotelDetailRow, keyof HotelAccessClientView>;
/** The hotel columns the food reads. */
export type FoodRow = Pick<HotelDetailRow, keyof HotelFoodClientView>;

function toNumber(value: Prisma.Decimal | null): number | null {
  return value === null ? null : value.toNumber();
}

/**
 * A venue row → the client view: every column is descriptive. A venue written before settings existed
 * reads its setting from `is_indoor`, as the staff view does.
 */
export function toVenueClientView(venue: DetailVenue): HotelVenueClientView {
  return {
    id: venue.id,
    name: venue.name,
    venueType: venue.venueType,
    setting: venueSettingOf(venue),
    isIndoor: venue.isIndoor,
    areaSqm: venue.areaSqm,
    areaSqft: venue.areaSqft,
    lengthM: toNumber(venue.lengthM),
    widthM: toNumber(venue.widthM),
    ceilingHeightM: toNumber(venue.ceilingHeightM),
    prefunctionAreaSqm: venue.prefunctionAreaSqm,
    prefunctionAreaSqft: venue.prefunctionAreaSqft,
    capacityBanquet: venue.capacityBanquet,
    capacityTheatre: venue.capacityTheatre,
    capacityReception: venue.capacityReception,
    otherLayouts: toVenueLayouts(venue.otherLayouts),
    capacityNotes: venue.capacityNotes,
    facilities: toStringList(venue.facilities),
    description: venue.description,
  };
}

/** A room-category row → the client view. */
export function toRoomClientView(room: DetailRoom): HotelRoomClientView {
  return {
    id: room.id,
    name: room.name,
    unitType: room.unitType,
    viewLabel: room.viewLabel,
    bedConfiguration: room.bedConfiguration,
    roomCount: room.roomCount,
    maxOccupancy: room.maxOccupancy,
    sizeSqm: room.sizeSqm,
    sizeSqft: room.sizeSqft,
    facilities: toStringList(room.facilities),
    description: room.description,
  };
}

/** How to reach the hotel: the CLIENT location and access columns. The coordinates are never selected. */
export function toAccessClientView(row: AccessRow): HotelAccessClientView {
  return {
    locality: row.locality,
    city: row.city,
    state: row.state,
    postalCode: row.postalCode,
    mapsUrl: row.mapsUrl,
    airportName: row.airportName,
    airportDistanceKm: toNumber(row.airportDistanceKm),
    airportDriveMinutes: row.airportDriveMinutes,
    railwayStationName: row.railwayStationName,
    railwayDistanceKm: toNumber(row.railwayDistanceKm),
    railwayDriveMinutes: row.railwayDriveMinutes,
    cityCentreDistanceKm: toNumber(row.cityCentreDistanceKm),
    cityCentreDriveMinutes: row.cityCentreDriveMinutes,
    accessNotes: row.accessNotes,
  };
}

/** The hotel's food: cuisines and the three answers, null when the hotel has not said. */
export function toFoodClientView(row: FoodRow): HotelFoodClientView {
  return {
    cuisines: toStringList(row.cuisines),
    isPureVegetarian: row.isPureVegetarian,
    hasSeparateVegKitchen: row.hasSeparateVegKitchen,
    servesAlcohol: row.servesAlcohol,
  };
}
