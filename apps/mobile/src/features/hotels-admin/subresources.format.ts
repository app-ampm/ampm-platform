import {
  areaText,
  capitalised,
  countWord,
  figureText,
  roomUnitsText,
  venueDimensionsText,
  type HotelVenueSetting,
  type HotelVenueType,
  type RoomCategoryView,
  type VenueOtherLayout,
  type VenueView,
} from "@ampm/core";

import type { UnitTypeChoice } from "./rooms.form";

/*
 * Labels and row summaries for a hotel's room categories, venues and contacts (TW-22; D-178): the venue
 * types in the order the pickers offer them, the unit types and settings, what each capacity counts
 * (decision 11), and the lines of the hotel page's rooms and venues, which give staff both units. No fetching, no rules.
 */

const VENUE_TYPE_LABEL: Record<HotelVenueType, string> = {
  ballroom: "Ballroom",
  lawn: "Lawn",
  poolside: "Poolside",
  rooftop: "Rooftop",
  courtyard: "Courtyard",
  beach: "Beach",
  other: "Other",
  terrace: "Terrace",
  garden: "Garden",
  amphitheatre: "Amphitheatre",
  meeting_room: "Meeting room",
  lounge: "Lounge",
};

/**
 * The venue types in the order the pickers offer them: an explicit list with Other last, never the
 * contract's order (Postgres appends a new type after `other`).
 */
export const VENUE_TYPES: readonly HotelVenueType[] = [
  "ballroom",
  "lawn",
  "poolside",
  "rooftop",
  "courtyard",
  "beach",
  "terrace",
  "garden",
  "amphitheatre",
  "meeting_room",
  "lounge",
  "other",
];

export function venueTypeLabel(type: HotelVenueType): string {
  return VENUE_TYPE_LABEL[type];
}

/** The unit types in the order the room editor offers them, "Not set" first. */
export const UNIT_TYPE_CHOICES: readonly UnitTypeChoice[] = [
  "unset",
  "room",
  "suite",
  "villa",
  "cottage",
  "tent",
  "tent_suite",
  "apartment",
  "other",
];

const UNIT_TYPE_LABEL: Record<UnitTypeChoice, string> = {
  unset: "Not set",
  room: "Room",
  suite: "Suite",
  villa: "Villa",
  cottage: "Cottage",
  tent: "Tent",
  tent_suite: "Tent suite",
  apartment: "Apartment",
  other: "Other",
};

export function unitTypeLabel(choice: UnitTypeChoice): string {
  return UNIT_TYPE_LABEL[choice];
}

/** The settings in the order the venue editor offers them. */
export const VENUE_SETTINGS: readonly HotelVenueSetting[] = ["indoor", "outdoor", "semi_open"];

const VENUE_SETTING_LABEL: Record<HotelVenueSetting, string> = {
  indoor: "Indoor",
  outdoor: "Outdoor",
  semi_open: "Covered or semi-open",
};

export function venueSettingLabel(setting: HotelVenueSetting): string {
  return VENUE_SETTING_LABEL[setting];
}

/** What each capacity counts (decision 11), as the venue editor labels it. */
export const CAPACITY_LABEL: Readonly<
  Record<"capacityBanquet" | "capacityTheatre" | "capacityReception", string>
> = {
  capacityBanquet: "Seated (dinner at round tables)",
  capacityTheatre: "Theatre (rows of chairs)",
  capacityReception: "Floating (standing reception or cocktails)",
};

function unitsText({ roomCount, unitType }: RoomCategoryView): string | null {
  if (roomCount === null) {
    return unitType === null || unitType === "room" ? null : unitTypeLabel(unitType);
  }
  return roomUnitsText(roomCount, unitType);
}

/** The parts a hotel gave, as one line: capital first, commas between; "" when it gave none. */
function line(parts: readonly (string | null)[]): string {
  const text = parts.filter((part): part is string => part !== null && part !== "").join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * How many of a room category there are, in its unit type's noun: "20 rooms", "4 villas"; "Not given"
 * when the hotel has not said.
 */
export function roomCountText(room: RoomCategoryView): string {
  return unitsText(room) ?? "Not given";
}

/**
 * What a room category is like, for the line under its name: who sleeps in it, its size in both units, the
 * view and the beds.
 *
 * @example
 * roomDetail(room); // "Sleeps 3, 120 m² (1,292 sq ft), Lake view, King bed"
 */
export function roomDetail(room: RoomCategoryView): string {
  return line([
    room.maxOccupancy === null ? null : `sleeps ${room.maxOccupancy}`,
    areaText(room.sizeSqm, room.sizeSqft),
    room.viewLabel,
    room.bedConfiguration,
  ]);
}

function capacityText(count: number | null, meaning: string): string | null {
  return count === null ? null : `${figureText(count)} ${meaning}`;
}

function layoutsText(layouts: readonly VenueOtherLayout[] | null): string | null {
  const count = layouts?.length ?? 0;
  if (count === 0) return null;
  return `${count} other ${count === 1 ? "layout" : "layouts"}`;
}

/**
 * A venue under its name: what kind it is, its setting and how many it seats at tables.
 *
 * @example
 * venueDetail(venue); // "Terrace, covered or semi-open, seats 300"
 */
export function venueDetail(venue: VenueView): string {
  return line([
    venueTypeLabel(venue.venueType),
    venueSettingLabel(venue.setting).toLowerCase(),
    venue.capacityBanquet === null ? null : `seats ${figureText(venue.capacityBanquet)}`,
  ]);
}

/**
 * How else a venue is used and how big it is: standing and in rows, its area in both units, then its
 * dimensions, other layouts and pre-function area. "" when the hotel gave none.
 *
 * @example
 * venueSize(venue); // "500 standing, 400 in rows, 500 m² (5,382 sq ft)"
 */
export function venueSize(venue: VenueView): string {
  const prefunction = areaText(venue.prefunctionAreaSqm, venue.prefunctionAreaSqft);
  return line([
    capacityText(venue.capacityReception, "standing"),
    capacityText(venue.capacityTheatre, "in rows"),
    areaText(venue.areaSqm, venue.areaSqft),
    venueDimensionsText(venue),
    layoutsText(venue.otherLayouts),
    prefunction ? `pre-function ${prefunction}` : null,
  ]);
}

/**
 * A list's heading with its count in words: "Four venues", "One kind of room", or the plain name while
 * there are none.
 *
 * @example
 * countHeading(venues.length, "venue", "venues"); // "Four venues"
 */
export function countHeading(count: number, one: string, many: string): string {
  if (count === 0) return capitalised(many);
  return `${capitalised(countWord(count))} ${count === 1 ? one : many}`;
}
