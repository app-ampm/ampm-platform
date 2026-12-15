import {
  areaText,
  figureText,
  formatDay,
  ROOM_FIELDS_COPY,
  venueDimensionsText,
  venueLayoutsText,
  VENUE_FIELDS_COPY,
  type HotelAccessClientView,
  type HotelDetailView,
  type HotelFoodClientView,
  type HotelRoomClientView,
  type HotelVenueClientView,
  type MediaGalleryItem,
} from "@ampm/core";

/*
 * What Slice 12 adds to the client hotel page (CP-05), as text: a room's or venue's figures in the unit
 * the hotel published (plan §6.2), how to get there, the food, the profile's verification (decision 14)
 * and the photos grouped by the room or venue they show. Labels come from the hotel form's own copy in
 * core, so a hotel and a client read the same words. No fetching, no rules.
 */

/** An area as a client reads it: the hotel's own sq ft first when it published one, else m². */
export function publishedArea(sqm: number | null, sqft: number | null): string | null {
  return areaText(sqm, sqft, { publishedFirst: true });
}

function joined(parts: readonly (string | null)[]): string {
  return parts.filter((part): part is string => part !== null && part !== "").join(" · ");
}

/** A room category's kind, view and beds: "Suite · Lake view · One king bed"; "" when none is known. */
export function roomKindLine(room: HotelRoomClientView): string {
  const unit =
    room.unitType === null || room.unitType === "room"
      ? null
      : ROOM_FIELDS_COPY.unitTypes[room.unitType];
  return joined([unit, room.viewLabel, room.bedConfiguration]);
}

/** A venue's setting as the hotel form words it: "Covered or semi-open". */
export function venueSettingText(venue: HotelVenueClientView): string {
  return VENUE_FIELDS_COPY.settings[venue.setting];
}

/**
 * A venue's details beyond its capacities, one per line: the dimensions, the pre-function area, the
 * other layouts it seats and the hotel's capacity notes. Empty when it has none.
 */
export function venueDetailLines(venue: HotelVenueClientView): string[] {
  const prefunction = publishedArea(venue.prefunctionAreaSqm, venue.prefunctionAreaSqft);
  const layouts = venueLayoutsText(venue.otherLayouts ?? []);
  return [
    venueDimensionsText(venue),
    prefunction ? `Pre-function area ${prefunction}` : null,
    layouts.length > 0 ? `Also seats: ${layouts.join(" · ")}` : null,
    venue.capacityNotes,
  ].filter((line): line is string => line !== null && line !== "");
}

/** One line of "Getting there": what it is and how far, e.g. Airport / "Synthetic Airport · 22 km". */
export interface AccessLine {
  readonly label: string;
  readonly text: string;
}

function journey(name: string | null, km: number | null, minutes: number | null): string {
  return joined([
    name,
    km === null ? null : `${figureText(km)} km`,
    minutes === null ? null : `${figureText(minutes)} min drive`,
  ]);
}

/**
 * How to reach the hotel, only the parts it gave: the locality, the airport, the railway station, the
 * city centre and the hotel's notes. Empty when it gave none.
 */
export function accessLines(access: HotelAccessClientView): AccessLine[] {
  const region = [access.state, access.postalCode].filter(Boolean).join(" ");
  const lines: (AccessLine | null)[] = [
    { label: "Locality", text: [access.locality, access.city, region].filter(Boolean).join(", ") },
    {
      label: "Airport",
      text: journey(access.airportName, access.airportDistanceKm, access.airportDriveMinutes),
    },
    {
      label: "Railway station",
      text: journey(
        access.railwayStationName,
        access.railwayDistanceKm,
        access.railwayDriveMinutes,
      ),
    },
    {
      label: "City centre",
      text: journey(null, access.cityCentreDistanceKm, access.cityCentreDriveMinutes),
    },
    access.accessNotes ? { label: "Notes", text: access.accessNotes } : null,
  ];
  return lines.filter((line): line is AccessLine => line !== null && line.text !== "");
}

/**
 * The food as chips: the cuisines, then what the hotel said about vegetarian food and alcohol. An answer
 * the hotel did not give (null) is left out, never read as "no"; a "no" to pure vegetarian or a separate
 * kitchen says nothing a client needs, so only a "no" to alcohol is shown.
 */
export function foodFacts(food: HotelFoodClientView): string[] {
  return [
    ...(food.cuisines ?? []),
    food.isPureVegetarian === true ? "Pure vegetarian" : null,
    food.hasSeparateVegKitchen === true ? "Separate vegetarian kitchen" : null,
    food.servesAlcohol === true ? "Serves alcohol" : null,
    food.servesAlcohol === false ? "No alcohol" : null,
  ].filter((fact): fact is string => fact !== null);
}

/** "Verified on 1 Dec 2026 by AMPM" for the hotel's details (decision 14); null when never verified. */
export function profileVerifiedLabel(lastVerifiedAt: string | null): string | null {
  return lastVerifiedAt === null ? null : `Verified on ${formatDay(lastVerifiedAt)} by AMPM`;
}

/** A group of the gallery: the hotel's own photos, or one room's or venue's. */
export interface PhotoGroup {
  readonly key: string;
  readonly title: string;
  readonly images: readonly MediaGalleryItem[];
}

/**
 * The gallery's images grouped by what they show: the hotel's own first, then each room category and
 * each venue with photos, in the detail's order. A photo whose row is not on the detail (retired, or
 * none) joins the hotel's own. Groups without photos are left out.
 */
export function photoGroups(hotel: HotelDetailView): PhotoGroup[] {
  const images = hotel.gallery.filter((item) => item.kind === "image");
  const rows = [...hotel.rooms, ...hotel.venues];
  const ofRow = (id: string) => images.filter((item) => item.subjectId === id);
  const own = images.filter((item) => !rows.some((row) => row.id === item.subjectId));
  const groups: PhotoGroup[] = [
    { key: "hotel", title: hotel.name, images: own },
    ...rows.map((row) => ({ key: row.id, title: row.name, images: ofRow(row.id) })),
  ];
  return groups.filter((group) => group.images.length > 0);
}

/** Whether the overview has a "Getting there" or a "Food" part to show. */
export function hasAccessOrFood(hotel: HotelDetailView): boolean {
  return accessLines(hotel.access).length > 0 || foodFacts(hotel.food).length > 0;
}
