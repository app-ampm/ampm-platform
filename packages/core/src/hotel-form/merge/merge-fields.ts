import type { HotelFieldKind } from "../../hotel-change-set";
import { catalogueStars } from "../../hotel-stars";
import type { HotelFormRevisionAnswers } from "../../schemas/hotel-form-revision";
import { HOTEL_FACILITY_OTHER } from "../../schemas/hotel-form-options";

/*
 * The hotel's own fields a merge may write (D-198; plan §4.6, §5.1), each read from the section answer it
 * comes from. The never-write list (the web address, status, the demo and showcase flags, the internal
 * rating and notes) is simply absent, and a test holds it so. Rooms, venues and photos are Slice 11: from
 * those sections only the totals are here.
 */

/** The sections a hotel field is read from. */
export type MergeFieldSection = "property" | "rooms" | "venues" | "booking_terms" | "food_beverage";

/** How one hotel field is merged. */
export interface MergeFieldRule {
  /** The hotel column, or `totalEventSpace` for the m² and sq ft pair. */
  readonly field: string;
  readonly section: MergeFieldSection;
  readonly kind: HotelFieldKind;
  /** Client fields are what a No to 7.5 holds back on an active hotel; booking terms are internal. */
  readonly audience: "client" | "internal";
  /** Name, address, Maps link and website: each needs its own decision (plan §4.6). */
  readonly isIdentity: boolean;
  /** Client free text: Edit only, never Use the hotel's as it stands. */
  readonly isClientText: boolean;
  /** Whether the reviewer may type a value (not for the area pair, whose unit the hotel chose). */
  readonly isEditable: boolean;
  /** The longest text the column keeps. */
  readonly maxLength: number;
  readonly read: (answers: HotelFormRevisionAnswers) => unknown;
}

type Answers = HotelFormRevisionAnswers;

interface RuleOptions {
  readonly audience?: "client" | "internal";
  readonly isIdentity?: boolean;
  readonly isClientText?: boolean;
  readonly isEditable?: boolean;
  readonly maxLength?: number;
}

function rule(
  field: string,
  section: MergeFieldSection,
  kind: HotelFieldKind,
  read: (answers: Answers) => unknown,
  options: RuleOptions = {},
): MergeFieldRule {
  return {
    field,
    section,
    kind,
    read,
    audience: options.audience ?? (section === "booking_terms" ? "internal" : "client"),
    isIdentity: options.isIdentity ?? false,
    isClientText: options.isClientText ?? false,
    isEditable: options.isEditable ?? true,
    maxLength: options.maxLength ?? 255,
  };
}

/** A chosen list with Other replaced by the text typed for it. */
function withOther(chosen: readonly string[] | null | undefined, other: string | null | undefined) {
  if (chosen === null || chosen === undefined) return undefined;
  const listed = chosen.filter((label) => label !== HOTEL_FACILITY_OTHER);
  const typed = other?.trim();
  return chosen.includes(HOTEL_FACILITY_OTHER) && typed ? [...listed, typed] : listed;
}

/** An area as the hotel gave it: in the unit it chose, for the pair's column in that unit. */
function areaOf(
  area: { value?: number | null | undefined; unit: "sqft" | "sqm" } | null | undefined,
) {
  if (typeof area?.value !== "number") return undefined;
  return area.unit === "sqft" ? { sqft: area.value } : { sqm: area.value };
}

/** The star category in the catalogue's form: a plain rating as its number, as every other hotel's is. */
function starsOf(category: string | null | undefined) {
  return typeof category === "string" ? catalogueStars(category) : category;
}

const property = (answers: Answers) => answers.property.answers;
const IDENTITY = { isIdentity: true } as const;
const LONG_CLIENT_TEXT = { isClientText: true, maxLength: 10_000 } as const;

/**
 * Every hotel field a merge may write, in the order the review lists them.
 *
 * @example
 * HOTEL_MERGE_FIELDS.find((rule) => rule.field === "website")?.isIdentity; // true
 */
export const HOTEL_MERGE_FIELDS: readonly MergeFieldRule[] = [
  rule("name", "property", "text", (a) => property(a).name, IDENTITY),
  rule("parentGroup", "property", "text", (a) => property(a).groupName),
  rule("starCategory", "property", "text", (a) => starsOf(property(a).starCategory)),
  rule("address", "property", "text", (a) => property(a).street, { ...IDENTITY, maxLength: 500 }),
  rule("locality", "property", "text", (a) => property(a).locality),
  rule("city", "property", "text", (a) => property(a).city),
  rule("state", "property", "text", (a) => property(a).state),
  rule("postalCode", "property", "text", (a) => property(a).postalCode),
  rule("mapsUrl", "property", "url", (a) => property(a).mapsUrl, { ...IDENTITY, maxLength: 2048 }),
  rule("website", "property", "url", (a) => property(a).website, IDENTITY),
  rule("descriptionClient", "property", "text", (a) => property(a).description, LONG_CLIENT_TEXT),
  rule("accessNotes", "property", "text", (a) => property(a).accessNotes, LONG_CLIENT_TEXT),
  rule("airportName", "property", "text", (a) => property(a).airport?.name),
  rule("airportDistanceKm", "property", "number", (a) => property(a).airport?.km),
  rule("airportDriveMinutes", "property", "number", (a) => property(a).airport?.minutes),
  rule("railwayStationName", "property", "text", (a) => property(a).railwayStation?.name),
  rule("railwayDistanceKm", "property", "number", (a) => property(a).railwayStation?.km),
  rule("railwayDriveMinutes", "property", "number", (a) => property(a).railwayStation?.minutes),
  rule("cityCentreDistanceKm", "property", "number", (a) => property(a).cityCentre?.km),
  rule("cityCentreDriveMinutes", "property", "number", (a) => property(a).cityCentre?.minutes),
  rule("facilities", "property", "list", (a) =>
    withOther(property(a).facilities, property(a).facilitiesOther),
  ),
  rule("totalRooms", "rooms", "number", (a) => a.rooms.answers.totalRooms),
  rule("totalEventSpace", "venues", "entries", (a) => areaOf(a.venues.answers.totalEventSpace), {
    isEditable: false,
  }),
  rule(
    "weddingBuyoutPolicy",
    "booking_terms",
    "enum",
    (a) => a.booking_terms.answers.weddingBuyoutPolicy,
  ),
  rule(
    "minRoomsWithoutBuyout",
    "booking_terms",
    "number",
    (a) => a.booking_terms.answers.minRoomsWithoutBuyout,
  ),
  rule("minNights", "booking_terms", "number", (a) => a.booking_terms.answers.minNights),
  rule(
    "parallelFunctions",
    "booking_terms",
    "enum",
    (a) => a.booking_terms.answers.parallelFunctions,
  ),
  rule("bookingNotes", "booking_terms", "text", (a) => a.booking_terms.answers.notes, {
    maxLength: 10_000,
  }),
  rule("cuisines", "food_beverage", "list", (a) =>
    withOther(a.food_beverage.answers.cuisines, a.food_beverage.answers.cuisinesOther),
  ),
  rule(
    "isPureVegetarian",
    "food_beverage",
    "boolean",
    (a) => a.food_beverage.answers.isPureVegetarian,
  ),
  rule(
    "hasSeparateVegKitchen",
    "food_beverage",
    "boolean",
    (a) => a.food_beverage.answers.hasSeparateVegKitchen,
  ),
  rule("servesAlcohol", "food_beverage", "boolean", (a) => a.food_beverage.answers.servesAlcohol),
];

/** The hotel columns a merge never writes (plan §4.6): absent from {@link HOTEL_MERGE_FIELDS}. */
export const HOTEL_MERGE_NEVER_WRITES = [
  "slug",
  "status",
  "demoVisible",
  "publicShowcase",
  "internalRating",
  "internalNotes",
] as const;

/** The two columns of the total event space. */
export const TOTAL_EVENT_SPACE = {
  sqm: "totalEventSpaceSqm",
  sqft: "totalEventSpaceSqft",
} as const;

/**
 * The hotel columns the planner reads, to compare against and to hash as the seen token.
 *
 * @example
 * HOTEL_MERGE_COLUMNS.includes("totalEventSpaceSqft"); // true
 */
export const HOTEL_MERGE_COLUMNS: readonly string[] = HOTEL_MERGE_FIELDS.flatMap((entry) =>
  entry.field === "totalEventSpace"
    ? [TOTAL_EVENT_SPACE.sqm, TOTAL_EVENT_SPACE.sqft]
    : [entry.field],
);
