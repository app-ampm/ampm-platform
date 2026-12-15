import type { Prisma } from "../../generated/prisma/client.js";

/** The hotel's CLIENT catalogue columns of D-178, the detail's alone (field matrix; Slice 12). */
export const CLIENT_CATALOGUE_SELECT = {
  parentGroup: true,
  locality: true,
  city: true,
  state: true,
  postalCode: true,
  mapsUrl: true,
  airportName: true,
  airportDistanceKm: true,
  airportDriveMinutes: true,
  railwayStationName: true,
  railwayDistanceKm: true,
  railwayDriveMinutes: true,
  cityCentreDistanceKm: true,
  cityCentreDriveMinutes: true,
  accessNotes: true,
  totalEventSpaceSqm: true,
  totalEventSpaceSqft: true,
  cuisines: true,
  isPureVegetarian: true,
  hasSeparateVegKitchen: true,
  servesAlcohol: true,
} as const satisfies Prisma.HotelSelect;
