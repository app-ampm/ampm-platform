import type { VendorAvailabilityStatus } from "./schemas/vendor-availability";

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
