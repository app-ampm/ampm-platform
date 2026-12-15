import type { HotelFormRevisionAnswers } from "../../schemas/hotel-form-revision";
import type { HotelMergeItem, HotelMergeNote } from "../../schemas/hotel-form-merge";

/*
 * What the reviewer is warned of (plan §4.6) at the hotel's level; the room and venue warnings come with
 * their rows in Slice 11. A warning never blocks Apply.
 */

/** The limits the warnings use (plan §4.6). */
export const HOTEL_MERGE_WARNING_LIMITS = {
  slowestKmh: 5,
  fastestKmh: 100,
  longestMinNights: 7,
  oldestFactSheetMonths: 12,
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

function bookingWarnings(answers: HotelFormRevisionAnswers): HotelMergeNote[] {
  const nights = answers.booking_terms.answers.minNights;
  return typeof nights === "number" && nights > LIMITS.longestMinNights
    ? [note("min_nights", COPY.minNights(nights), "field:minNights")]
    : [];
}

/**
 * The review's warnings: implausible drive times, a long minimum stay, an old fact sheet, a total of rooms
 * that the categories do not add up to, and client text that holds contact details.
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
    ...flagged,
  ];
}
