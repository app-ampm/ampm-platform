import type {
  VendorAvailabilityAnswer,
  VendorAvailabilityStatus,
} from "./schemas/vendor-availability";
import type { VendorDayWarning } from "./schemas/vendor-options";

/** A run of days a vendor spoke for, as far as an answer needs it. */
export interface VendorDays {
  readonly dateFrom: string;
  readonly dateTo: string;
  readonly status: VendorAvailabilityStatus;
  readonly verifiedAt: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

const dayAfter = (day: string): string =>
  new Date(Date.parse(`${day}T00:00:00.000Z`) + DAY_MS).toISOString().slice(0, 10);

/** Whether the runs together leave no day of the range out. */
function coverEveryDay(runs: readonly VendorDays[], from: string, to: string): boolean {
  let next = from;
  for (const { dateFrom, dateTo } of [...runs].sort((a, b) => (a.dateFrom < b.dateFrom ? -1 : 1))) {
    if (dateFrom > next) return false;
    if (dateTo >= next) next = dayAfter(dateTo);
    if (next > to) return true;
  }
  return false;
}

/** What stands in the way first: one booked day settles it for the whole range. */
const IN_THE_WAY = ["booked", "unavailable", "tentative"] as const;

const oldest = (runs: readonly VendorDays[]): string =>
  runs
    .map(({ verifiedAt }) => verifiedAt)
    .reduce((a, b) => (Date.parse(a) <= Date.parse(b) ? a : b));

/**
 * What a vendor's days say of a range, both ends counted: the worst of any day in it. "available" only when the
 * vendor said so of every day; null when some day has nobody's word, so somebody has to ask.
 *
 * @example
 * vendorOverDays([{ dateFrom: "2027-11-01", dateTo: "2027-11-30", status: "available", verifiedAt }],
 *   "2027-11-20", "2027-11-22"); // { status: "available", verifiedAt }
 */
export function vendorOverDays(
  days: readonly VendorDays[],
  from: string,
  to: string,
): Pick<VendorDays, "status" | "verifiedAt"> | null {
  const inRange = days.filter(({ dateFrom, dateTo }) => dateFrom <= to && dateTo >= from);
  for (const status of IN_THE_WAY) {
    const said = inRange.filter((run) => run.status === status);
    if (said.length > 0) return { status, verifiedAt: oldest(said) };
  }
  if (!coverEveryDay(inRange, from, to)) return null;
  return { status: "available", verifiedAt: oldest(inRange) };
}

/**
 * Whether what a vendor said is older than AMPM counts on.
 *
 * @example
 * isVendorWordStale("2026-11-01T06:00:00.000Z", 30, new Date("2026-12-23T06:00:00.000Z")); // true
 */
export const isVendorWordStale = (verifiedAt: string, maxAgeDays: number, now: Date): boolean =>
  now.getTime() - Date.parse(verifiedAt) > maxAgeDays * DAY_MS;

const SAID: Readonly<Partial<Record<VendorAvailabilityStatus, VendorDayWarning>>> = {
  booked: "booked",
  unavailable: "away",
  tentative: "held",
};

/**
 * What the team should know before it counts on a vendor for some days, the most pressing first (AC-08.3). None of
 * it stops anything: the team may know better.
 *
 * @example
 * vendorDayWarnings({ status: "booked", verifiedAt, isStale: false }, false); // ["booked"]
 * vendorDayWarnings(null, true); // ["another_wedding", "not_asked"]
 */
export function vendorDayWarnings(
  answer: VendorAvailabilityAnswer | null,
  isOnAnotherWedding: boolean,
): VendorDayWarning[] {
  const said = answer ? SAID[answer.status] : undefined;
  const warnings: VendorDayWarning[] = said ? [said] : [];
  if (isOnAnotherWedding) warnings.push("another_wedding");
  if (answer === null) warnings.push("not_asked");
  else if (answer.isStale) warnings.push("ask_again");
  return warnings;
}
