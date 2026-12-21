import { canonicalJson } from "../../canonical-json";
import { normaliseWhitespace, type HotelCanonicalValue } from "../../hotel-change-set";
import { figureText } from "../../hotel-row-text";
import type { HotelFormAreaUnit, HotelFormCapacity } from "../../schemas/hotel-form-fields";
import type { HotelFormRoomRow, HotelFormVenueRow } from "../../schemas/hotel-form-sections";
import type { MergeCatalogue } from "./merge-types";

/*
 * A room or venue row as the merge compares and writes it (D-200; plan §4.6 Rows): the catalogue's
 * columns the hotel gave a value for, and nothing for a blank, since a blank never clears. An area keeps
 * the unit the hotel used (the units rule fills the other at the write). Seated is banquet and floating
 * reception (decision 11), the most guests of a range, which the capacity notes then keep in words. The notes are the row's description: shown for
 * the reviewer, compared, never written as the hotel typed them (client free text is edit-only).
 */

/** A row's columns as plain JSON, only those given. */
export type MergeRowValue = Readonly<Record<string, HotelCanonicalValue>>;

/** Whether a stored value is plain JSON (a decimal already read as a number). */
function isJson(value: unknown): value is HotelCanonicalValue {
  if (value === null) return true;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return true;
  }
  if (Array.isArray(value)) return value.every(isJson);
  return typeof value === "object" && Object.values(value).every(isJson);
}

/** The columns a room row may carry, in the order the review shows them. */
export const MERGE_ROOM_COLUMNS = [
  "name",
  "roomCount",
  "unitType",
  "sizeSqm",
  "sizeSqft",
  "maxOccupancy",
  "viewLabel",
  "bedConfiguration",
  "description",
] as const;

/** The columns a venue row may carry, in the order the review shows them. */
export const MERGE_VENUE_COLUMNS = [
  "name",
  "venueType",
  "setting",
  "areaSqm",
  "areaSqft",
  "capacityBanquet",
  "capacityReception",
  "capacityTheatre",
  "capacityNotes",
  "otherLayouts",
  "lengthM",
  "widthM",
  "ceilingHeightM",
  "prefunctionAreaSqm",
  "prefunctionAreaSqft",
  "description",
] as const;

/** The column a row's description is: never written from the hotel's own text. */
export const ROW_DESCRIPTION = "description";

type Area = { readonly unit: HotelFormAreaUnit; readonly value?: number | null | undefined };

/** An area given in one unit, as the column of that unit. */
function areaColumns(area: Area | null | undefined, sqm: string, sqft: string) {
  if (typeof area?.value !== "number") return {};
  return area.unit === "sqft" ? { [sqft]: area.value } : { [sqm]: area.value };
}

/** The most guests a capacity gives: the number, or the top of a range (else its bottom). */
export function capacityGuests(capacity: HotelFormCapacity | null | undefined): number | null {
  if (capacity === null || capacity === undefined) return null;
  if (typeof capacity === "number") return capacity;
  return capacity.max ?? capacity.min ?? null;
}

/** A range of guests in words, "600 to 700"; null for one number, or a range with one end. */
function rangeText(capacity: HotelFormCapacity | null | undefined): string | null {
  if (capacity === null || capacity === undefined || typeof capacity === "number") return null;
  const { min, max } = capacity;
  if (typeof min !== "number" || typeof max !== "number" || min >= max) return null;
  return `${figureText(min)} to ${figureText(max)}`;
}

/**
 * The capacity notes a venue's ranges make, since its columns hold one number each: worded as the
 * catalogue's own notes are, and null when the hotel gave no range.
 */
function capacityNotesOf(row: HotelFormVenueRow): string | null {
  const seated = rangeText(row.seated);
  const floating = rangeText(row.floating);
  const parts = [seated && `${seated} seated`, floating && `${floating} floating`].filter(Boolean);
  return parts.length === 0 ? null : parts.join(", ");
}

/** Keeps only the given values: a blank (null, undefined or empty text) is no value. */
function given(entries: Readonly<Record<string, unknown>>): MergeRowValue {
  return Object.fromEntries(
    Object.entries(entries).flatMap(([column, value]) =>
      isJson(value) && value !== null && value !== "" ? [[column, value]] : [],
    ),
  );
}

/**
 * A room row as the catalogue's columns.
 *
 * @example
 * roomRowValue({ rowId, name: "Lake Suite", size: { unit: "sqft", value: 650 } }); // { name, sizeSqft: 650 }
 */
export function roomRowValue(row: HotelFormRoomRow): MergeRowValue {
  return given({
    name: row.name,
    roomCount: row.roomCount,
    unitType: row.unitType,
    ...areaColumns(row.size, "sizeSqm", "sizeSqft"),
    maxOccupancy: row.maxOccupancy,
    viewLabel: row.viewLabel,
    bedConfiguration: row.bedConfiguration,
    description: row.notes,
  });
}

/** A venue's other layouts as the catalogue keeps them: a layout with no most guests is left out. */
function layoutsOf(row: HotelFormVenueRow) {
  const layouts = (row.otherLayouts ?? []).flatMap((entry) =>
    typeof entry.max === "number"
      ? [{ layout: entry.layout, max: entry.max, ...(entry.min ? { min: entry.min } : {}) }]
      : [],
  );
  return layouts.length === 0 ? null : layouts;
}

/**
 * A venue row as the catalogue's columns.
 *
 * @example
 * venueRowValue({ rowId, name: "Lawn", seated: { min: 250, max: 300 } });
 * // { name: "Lawn", capacityBanquet: 300, capacityNotes: "250 to 300 seated" }
 */
export function venueRowValue(row: HotelFormVenueRow): MergeRowValue {
  return given({
    name: row.name,
    venueType: row.venueType,
    setting: row.setting,
    ...areaColumns(row.area, "areaSqm", "areaSqft"),
    capacityBanquet: capacityGuests(row.seated),
    capacityReception: capacityGuests(row.floating),
    capacityTheatre: row.theatre,
    capacityNotes: capacityNotesOf(row),
    otherLayouts: layoutsOf(row),
    lengthM: row.lengthM,
    widthM: row.widthM,
    ceilingHeightM: row.ceilingHeightM,
    ...areaColumns(row.prefunctionArea, "prefunctionAreaSqm", "prefunctionAreaSqft"),
    description: row.notes,
  });
}

/** A stored row's columns, those of `columns` it holds a value for. */
export function storedRowValue(fields: MergeCatalogue, columns: readonly string[]): MergeRowValue {
  return given(Object.fromEntries(columns.map((column) => [column, fields[column] ?? null])));
}

/** Whether two values are the same as the catalogue compares them: text by its spacing-free form. */
function isSameValue(a: unknown, b: unknown): boolean {
  if (typeof a === "string" && typeof b === "string") {
    return normaliseWhitespace(a) === normaliseWhitespace(b);
  }
  return canonicalJson(a ?? null) === canonicalJson(b ?? null);
}

/**
 * The columns the hotel gave a different value for than the stored row holds; its name is never one,
 * since a match keeps the stored name.
 *
 * @example
 * changedColumns({ name: "Lake suite", roomCount: 4 }, { name: "Lake Suite", roomCount: 3 }); // ["roomCount"]
 */
export function changedColumns(incoming: MergeRowValue, stored: MergeRowValue | null): string[] {
  return Object.keys(incoming).filter(
    (column) =>
      column !== "name" && (stored === null || !isSameValue(incoming[column], stored[column])),
  );
}
