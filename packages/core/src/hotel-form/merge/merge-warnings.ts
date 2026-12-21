import type { HotelMergeItem, HotelMergeNote } from "../../schemas/hotel-form-merge";
import { sqmFromSqft } from "../../hotel-units";
import { clientTexts, isOpenItem, savedField, savedRow, type MergeColumns } from "./merge-outcome";
import { textFlags } from "./merge-text-flags";
import type { MergeInput } from "./merge-types";

/*
 * What the reviewer is warned of (plan §4.6), at the hotel's level and on its rooms and venues (D-200).
 * Each looks at what saving would leave on the hotel (merge-outcome.ts), so it goes once the reviewer
 * corrects the line, and comes when they type the mistake themselves; a line kept or already the same is not
 * warned about. A warning names its item and never blocks Apply.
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
  contactDetails: "This text holds contact details, which clients must not see",
  venueArea: (area: number, product: number) =>
    `The area is ${area} m², but its length × width is ${product} m²: check both`,
  areaPerSeat: (sqm: number) =>
    `That is ${sqm} m² for each seated guest, which is unusual: check the area and seated capacity`,
  seatedAboveFloating: "Seated capacity is above floating capacity: check both",
  capacityNotes: (notes: string) =>
    `The capacity notes still say “${notes}”, and the hotel gave other numbers: check both`,
  occupancy: (guests: number) => `An occupancy of ${guests} guests a room is unusually high`,
} as const;

const LIMITS = HOTEL_MERGE_WARNING_LIMITS;
const COPY = HOTEL_MERGE_WARNING_COPY;

/** What the warnings read of the merge's input. */
export type MergeWarningSource = Pick<MergeInput, "answers" | "submittedAt" | "hotel">;

type Items = readonly HotelMergeItem[];

function note(code: string, message: string, itemKey: string | null = null): HotelMergeNote {
  return { code, message, itemKey };
}

const numberOf = (value: unknown): number | null => (typeof value === "number" ? value : null);

const fieldItem = (items: Items, field: string): HotelMergeItem | undefined =>
  items.find((item) => item.key === `field:${field}`);

/** A field's number once saved: its item's, else the hotel's own where the form left it blank. */
function savedNumber(items: Items, source: MergeWarningSource, field: string): number | null {
  const item = fieldItem(items, field);
  return numberOf(item === undefined ? source.hotel?.fields[field] : savedField(item));
}

/** Each drive the hotel describes, with the fields of its distance and its time. */
const TRIPS = [
  { place: "airport", km: "airportDistanceKm", minutes: "airportDriveMinutes" },
  { place: "railway station", km: "railwayDistanceKm", minutes: "railwayDriveMinutes" },
  { place: "city centre", km: "cityCentreDistanceKm", minutes: "cityCentreDriveMinutes" },
] as const;

function driveSpeedWarnings(items: Items, source: MergeWarningSource): HotelMergeNote[] {
  return TRIPS.flatMap((trip) => {
    const open = [fieldItem(items, trip.minutes), fieldItem(items, trip.km)].find(
      (item) => item !== undefined && isOpenItem(item),
    );
    const km = savedNumber(items, source, trip.km);
    const minutes = savedNumber(items, source, trip.minutes);
    if (open === undefined || !km || !minutes) return [];
    const kmh = Math.round((km / minutes) * 60);
    if (kmh >= LIMITS.slowestKmh && kmh <= LIMITS.fastestKmh) return [];
    return [note("drive_speed", COPY.driveSpeed(trip.place, kmh), open.key)];
  });
}

/** Whole months from a `YYYY-MM` month to the submission. */
function monthsBefore(month: string, submittedAt: string): number {
  const [year = 0, monthNumber = 0] = month.split("-").map(Number);
  const submitted = new Date(submittedAt);
  return (submitted.getUTCFullYear() - year) * 12 + (submitted.getUTCMonth() + 1 - monthNumber);
}

function factSheetWarnings({ answers, submittedAt }: MergeWarningSource): HotelMergeNote[] {
  const asOf = answers.fact_sheet_media.answers.factSheetAsOf;
  if (!asOf) return [];
  const months = monthsBefore(asOf, submittedAt);
  return months > LIMITS.oldestFactSheetMonths
    ? [note("fact_sheet_age", COPY.factSheetAge(months))]
    : [];
}

function bookingWarnings(items: Items): HotelMergeNote[] {
  const item = fieldItem(items, "minNights");
  if (item === undefined || !isOpenItem(item)) return [];
  const nights = numberOf(savedField(item));
  return nights !== null && nights > LIMITS.longestMinNights
    ? [note("min_nights", COPY.minNights(nights), item.key)]
    : [];
}

/** The total against the categories the hotel sent, each as it would be saved; one not added counts for none. */
function roomTotalWarnings(items: Items): HotelMergeNote[] {
  const total = fieldItem(items, "totalRooms");
  const rooms = items.filter((item) => item.kind === "room");
  if (total === undefined || ![total, ...rooms].some(isOpenItem)) return [];
  const totalRooms = numberOf(savedField(total));
  const rows = rooms.map(savedRow).filter((row) => row !== null);
  const counts = rows.flatMap((row) => numberOf(row["roomCount"]) ?? []);
  if (totalRooms === null || rows.length === 0 || counts.length < rows.length) return [];
  const sum = counts.reduce((all, count) => all + count, 0);
  return sum === totalRooms
    ? []
    : [note("total_rooms", COPY.totalRooms(totalRooms, sum), total.key)];
}

/** A venue's area in m² once saved: the unit the hotel gave now, before what the hotel already held. */
function venueSqm(item: HotelMergeItem, saved: MergeColumns): number | null {
  const given = item.incoming !== null && typeof item.incoming === "object" ? item.incoming : {};
  const sqft = numberOf(saved["areaSqft"]);
  const isSqft = "areaSqft" in given || saved["areaSqm"] === undefined;
  return isSqft && sqft !== null ? sqmFromSqft(sqft) : numberOf(saved["areaSqm"]);
}

function venueAreaWarnings(item: HotelMergeItem, saved: MergeColumns): HotelMergeNote[] {
  const sqm = venueSqm(item, saved);
  if (!sqm) return [];
  const [length, width] = [numberOf(saved["lengthM"]), numberOf(saved["widthM"])];
  const product = length && width ? Math.round(length * width) : null;
  const seated = numberOf(saved["capacityBanquet"]);
  const perSeat = seated ? Math.round((sqm / seated) * 10) / 10 : null;
  return [
    ...(product && Math.abs(sqm - product) > sqm * LIMITS.areaTolerance
      ? [note("venue_area", COPY.venueArea(sqm, product), item.key)]
      : []),
    ...(perSeat !== null && (perSeat < LIMITS.leastSqmPerSeat || perSeat > LIMITS.mostSqmPerSeat)
      ? [note("area_per_seat", COPY.areaPerSeat(perSeat), item.key)]
      : []),
  ];
}

/** Numbers AMPM keeps in words ("600 to 700 seated") beside a capacity the hotel has now changed. */
function capacityNotesWarnings(item: HotelMergeItem, saved: MergeColumns): HotelMergeNote[] {
  const notes = saved["capacityNotes"];
  const given = item.incoming !== null && typeof item.incoming === "object" ? item.incoming : {};
  const before = item.current !== null && typeof item.current === "object" ? item.current : {};
  if (typeof notes !== "string" || !/\d/.test(notes) || "capacityNotes" in given) return [];
  const was: MergeColumns = { ...before };
  const isChanged = (["capacityBanquet", "capacityReception"] as const).some(
    (column) => column in given && saved[column] !== was[column],
  );
  return isChanged ? [note("capacity_notes", COPY.capacityNotes(notes), item.key)] : [];
}

function venueWarnings(item: HotelMergeItem, saved: MergeColumns): HotelMergeNote[] {
  const seated = numberOf(saved["capacityBanquet"]);
  const floating = numberOf(saved["capacityReception"]);
  return [
    ...venueAreaWarnings(item, saved),
    ...(seated !== null && floating !== null && seated > floating
      ? [note("seated_above_floating", COPY.seatedAboveFloating, item.key)]
      : []),
    ...capacityNotesWarnings(item, saved),
  ];
}

function rowWarnings(item: HotelMergeItem): HotelMergeNote[] {
  const saved = isOpenItem(item) ? savedRow(item) : null;
  if (saved === null) return [];
  if (item.kind === "venue") return venueWarnings(item, saved);
  const guests = item.kind === "room" ? numberOf(saved["maxOccupancy"]) : null;
  return guests !== null && guests > LIMITS.mostOccupancy
    ? [note("occupancy", COPY.occupancy(guests), item.key)]
    : [];
}

/**
 * The review's warnings, each on the item it is about: implausible drive times, a long minimum stay, an old
 * fact sheet, a total of rooms that the categories do not add up to, a room's occupancy, a venue's area and
 * capacities, and a text for clients that holds contact details, whoever wrote it.
 *
 * @example
 * mergeWarnings(input, items).map((warning) => warning.code); // ["drive_speed"]
 */
export function mergeWarnings(source: MergeWarningSource, items: Items): HotelMergeNote[] {
  const flagged = items.filter((item) =>
    clientTexts(item).some((text) => textFlags(text).length > 0),
  );
  return [
    ...driveSpeedWarnings(items, source),
    ...bookingWarnings(items),
    ...factSheetWarnings(source),
    ...roomTotalWarnings(items),
    ...items.flatMap(rowWarnings),
    ...flagged.map((item) => note("contact_details", COPY.contactDetails, item.key)),
  ];
}
