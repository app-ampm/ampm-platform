import type { HotelRoomUnitType } from "./schemas/hotel-rooms-venues";

/*
 * How a hotel's rooms and venues read as text, for staff (TW-22) and clients (CP-05) alike: counts and
 * measures grouped the Indian way, an area in both units, a room category's count in its unit type's own
 * noun, and a venue's dimensions. Staff read m² first; a client reads the figure the hotel published
 * first (plan §6.2), so a sq ft area leads with sq ft. Pure: no React, no I/O.
 */

/**
 * A count or a measure grouped the Indian way.
 *
 * @example
 * figureText(1292); // "1,292"
 * figureText(30.5); // "30.5"
 */
export function figureText(value: number): string {
  return value.toLocaleString("en-IN");
}

/**
 * An area in both units when the hotel gave sq ft; null when neither is known. `publishedFirst` leads
 * with the hotel's own sq ft figure (the client view), else m² leads (staff).
 *
 * @example
 * areaText(45, 484); // "45 m² (484 sq ft)"
 * areaText(45, 484, { publishedFirst: true }); // "484 sq ft (45 m²)"
 * areaText(45, null, { publishedFirst: true }); // "45 m²"
 */
export function areaText(
  sqm: number | null,
  sqft: number | null,
  options: { readonly publishedFirst?: boolean } = {},
): string | null {
  const metric = sqm === null ? null : `${figureText(sqm)} m²`;
  const imperial = sqft === null ? null : `${figureText(sqft)} sq ft`;
  if (metric === null || imperial === null) return metric ?? imperial;
  return options.publishedFirst ? `${imperial} (${metric})` : `${metric} (${imperial})`;
}

/** What a room category's count counts: "rooms", or the unit type's own noun ("villas"). */
const UNIT_NOUN: Readonly<Record<HotelRoomUnitType, readonly [one: string, many: string]>> = {
  room: ["room", "rooms"],
  suite: ["suite", "suites"],
  villa: ["villa", "villas"],
  cottage: ["cottage", "cottages"],
  tent: ["tent", "tents"],
  tent_suite: ["tent suite", "tent suites"],
  apartment: ["apartment", "apartments"],
  other: ["unit", "units"],
};

/**
 * A room category's count in its unit type's noun; null when the count is unknown.
 *
 * @example
 * roomUnitsText(4, "villa"); // "4 villas"
 * roomUnitsText(1, null); // "1 room"
 */
export function roomUnitsText(
  roomCount: number | null,
  unitType: HotelRoomUnitType | null,
): string | null {
  if (roomCount === null) return null;
  const [one, many] = UNIT_NOUN[unitType ?? "room"];
  return `${figureText(roomCount)} ${roomCount === 1 ? one : many}`;
}

/**
 * A venue's floor and ceiling: "30 × 20 m, 6 m ceiling", either part alone, or null.
 *
 * @example
 * venueDimensionsText({ lengthM: 30, widthM: 20, ceilingHeightM: 6 }); // "30 × 20 m, 6 m ceiling"
 */
export function venueDimensionsText(venue: {
  readonly lengthM: number | null;
  readonly widthM: number | null;
  readonly ceilingHeightM: number | null;
}): string | null {
  const { lengthM, widthM, ceilingHeightM } = venue;
  const floor =
    lengthM !== null && widthM !== null ? `${figureText(lengthM)} × ${figureText(widthM)} m` : null;
  const ceiling = ceilingHeightM === null ? null : `${figureText(ceilingHeightM)} m ceiling`;
  return floor && ceiling ? `${floor}, ${ceiling}` : (floor ?? ceiling);
}

/**
 * A venue's other layouts, one per entry: "Cluster up to 300", or with the fewest "U-shape 30 to 40".
 *
 * @example
 * venueLayoutsText([{ layout: "U-shape", max: 40, min: 30 }]); // ["U-shape 30 to 40"]
 */
export function venueLayoutsText(
  layouts: readonly { readonly layout: string; readonly max: number; readonly min?: number }[],
): string[] {
  return layouts.map(({ layout, max, min }) =>
    min === undefined
      ? `${layout} up to ${figureText(max)}`
      : `${layout} ${figureText(min)} to ${figureText(max)}`,
  );
}
