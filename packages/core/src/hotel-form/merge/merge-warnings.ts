import type { HotelFormRevisionAnswers } from "../../schemas/hotel-form-revision";
import type { HotelMergeItem, HotelMergeNote } from "../../schemas/hotel-form-merge";
import type { HotelFormVenueRow } from "../../schemas/hotel-form-sections";
import { sqmFromSqft } from "../../hotel-units";
import { capacityGuests } from "./merge-row-values";

/*
 * What the reviewer is warned of (plan §4.6), at the hotel's level and on its rooms and venues (D-200).
 * A warning never blocks Apply.
 */

/** The limits the warnings use (plan §4.6). */
export const HOTEL_MERGE_WARNING_LIMITS = {
  slowestKmh: 5,
  fastestKmh: 100,
  longestMinNights: 7,
  oldestFactSheetMonths: 12,
  /** How far a venue's area may differ from its length × width, as a fraction. */
  areaTolerance: 0.05,
  leastSqmPerSeat: 0.8,
  mostSqmPerSeat: 20,
  mostOccupancy: 12,
} as const;

/** The warnings' words, for TW-100. */
export const HOTEL_MERGE_WARNING_COPY = {
  driveSpeed: (place: string, kmh: number) =>
    `The distance and drive time to the ${place} mean ${kmh} km/h: check both`,
  minNights: (nights: number) => `A minimum stay of ${nights} nights is unusually long`,
  factSheetAge: (months: number) => `The fact sheet is ${months} months old`,
  totalRooms: (total: number, sum: number) =>
    `Total rooms is ${total}, but the room categories add up to ${sum}`,
  contactDetails: "This text holds contact details, which clients would see",
  venueArea: (area: number, product: number) =>
    `The area is ${area} m², but its length × width is ${product} m²: check both`,
  areaPerSeat: (sqm: number) =>
    `That is ${sqm} m² for each seated guest, which is unusual: check the area and seated capacity`,
  seatedAboveFloating: "Seated capacity is above floating capacity: check both",
  occupancy: (guests: number) => `An occupancy of ${guests} guests a room is unusually high`,
} as const;

const LIMITS = HOTEL_MERGE_WARNING_LIMITS;
const COPY = HOTEL_MERGE_WARNING_COPY;

function note(code: string, message: string, itemKey: string | null = null): HotelMergeNote {
  return { code, message, itemKey };
}

interface Trip {
  readonly place: string;
  readonly field: string;
  readonly km?: number | null | undefined;
  readonly minutes?: number | null | undefined;
}

function driveSpeedWarnings(answers: HotelFormRevisionAnswers): HotelMergeNote[] {
  const property = answers.property.answers;
  const trips: Trip[] = [
    { place: "airport", field: "airportDriveMinutes", ...property.airport },
    { place: "railway station", field: "railwayDriveMinutes", ...property.railwayStation },
    { place: "city centre", field: "cityCentreDriveMinutes", ...property.cityCentre },
  ];
  return trips.flatMap((trip) => {
    if (!trip.km || !trip.minutes) return [];
    const kmh = Math.round((trip.km / trip.minutes) * 60);
    if (kmh >= LIMITS.slowestKmh && kmh <= LIMITS.fastestKmh) return [];
    return [note("drive_speed", COPY.driveSpeed(trip.place, kmh), `field:${trip.field}`)];
  });
}

/** Whole months from a `YYYY-MM` month to the submission. */
function monthsBefore(month: string, submittedAt: string): number {
  const [year = 0, monthNumber = 0] = month.split("-").map(Number);
  const submitted = new Date(submittedAt);
  return (submitted.getUTCFullYear() - year) * 12 + (submitted.getUTCMonth() + 1 - monthNumber);
}

function factSheetWarnings(
  answers: HotelFormRevisionAnswers,
  submittedAt: string,
): HotelMergeNote[] {
  const asOf = answers.fact_sheet_media.answers.factSheetAsOf;
  if (!asOf) return [];
  const months = monthsBefore(asOf, submittedAt);
  return months > LIMITS.oldestFactSheetMonths
    ? [note("fact_sheet_age", COPY.factSheetAge(months))]
    : [];
}

function roomWarnings(answers: HotelFormRevisionAnswers): HotelMergeNote[] {
  const { totalRooms, rows } = answers.rooms.answers;
  const counts = (rows ?? []).map((row) => row.roomCount);
  if (typeof totalRooms !== "number" || counts.length === 0) return [];
  const sum = counts.reduce<number>((total, count) => total + (count ?? 0), 0);
  if (counts.some((count) => typeof count !== "number") || sum === totalRooms) return [];
  return [note("total_rooms", COPY.totalRooms(totalRooms, sum), "field:totalRooms")];
}

/** A venue's area in m², from the unit the hotel gave it in. */
function venueSqm(row: HotelFormVenueRow): number | null {
  if (typeof row.area?.value !== "number") return null;
  return row.area.unit === "sqft" ? sqmFromSqft(row.area.value) : row.area.value;
}

function venueWarnings(row: HotelFormVenueRow): HotelMergeNote[] {
  const key = `venue:${row.rowId}`;
  const sqm = venueSqm(row);
  const seated = capacityGuests(row.seated);
  const floating = capacityGuests(row.floating);
  const product = row.lengthM && row.widthM ? Math.round(row.lengthM * row.widthM) : null;
  const perSeat = sqm && seated ? Math.round((sqm / seated) * 10) / 10 : null;
  return [
    ...(sqm && product && Math.abs(sqm - product) > sqm * LIMITS.areaTolerance
      ? [note("venue_area", COPY.venueArea(sqm, product), key)]
      : []),
    ...(perSeat !== null && (perSeat < LIMITS.leastSqmPerSeat || perSeat > LIMITS.mostSqmPerSeat)
      ? [note("area_per_seat", COPY.areaPerSeat(perSeat), key)]
      : []),
    ...(seated !== null && floating !== null && seated > floating
      ? [note("seated_above_floating", COPY.seatedAboveFloating, key)]
      : []),
  ];
}

function rowWarnings(answers: HotelFormRevisionAnswers): HotelMergeNote[] {
  const rooms = (answers.rooms.answers.rows ?? []).flatMap((row) =>
    typeof row.maxOccupancy === "number" && row.maxOccupancy > LIMITS.mostOccupancy
      ? [note("occupancy", COPY.occupancy(row.maxOccupancy), `room:${row.rowId}`)]
      : [],
  );
  return [...rooms, ...(answers.venues.answers.rows ?? []).flatMap(venueWarnings)];
}

function bookingWarnings(answers: HotelFormRevisionAnswers): HotelMergeNote[] {
  const nights = answers.booking_terms.answers.minNights;
  return typeof nights === "number" && nights > LIMITS.longestMinNights
    ? [note("min_nights", COPY.minNights(nights), "field:minNights")]
    : [];
}

/**
 * The review's warnings: implausible drive times, a long minimum stay, an old fact sheet, a total of rooms
 * that the categories do not add up to, a room's occupancy, a venue's area and capacities, and client
 * text that holds contact details.
 *
 * @example
 * mergeWarnings(answers, "2026-12-15T10:00:00.000Z", items).map((warning) => warning.code);
 */
export function mergeWarnings(
  answers: HotelFormRevisionAnswers,
  submittedAt: string,
  items: readonly HotelMergeItem[],
): HotelMergeNote[] {
  const flagged = items
    .filter((item) => item.flags.length > 0 && !item.isSame)
    .map((item) => note("contact_details", COPY.contactDetails, item.key));
  return [
    ...driveSpeedWarnings(answers),
    ...bookingWarnings(answers),
    ...factSheetWarnings(answers, submittedAt),
    ...roomWarnings(answers),
    ...rowWarnings(answers),
    ...flagged,
  ];
}
