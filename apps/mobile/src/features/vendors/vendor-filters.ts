import type { VendorsQuery } from "@ampm/api-client";
import { VENDOR_DAYS_MAX, vendorListQuery, type VendorStatus } from "@ampm/core";
import type { DateRange } from "@ampm/ui";

/* What the list of vendors is narrowed to (TW-60, D-329), and what of it can be asked of the server. */

/** Any status, as the picker's choice. */
export const ANY_STATUS = "any";

export interface VendorFilters {
  readonly status: VendorStatus | typeof ANY_STATUS;
  /** The days somebody needs them. */
  readonly days: DateRange;
  /** Leaves out whoever is booked or away on any of those days. */
  readonly onlyFree: boolean;
}

export const NO_VENDOR_FILTERS: VendorFilters = { status: ANY_STATUS, days: {}, onlyFree: false };

/** How many of them are on. */
export function vendorFilterCount({ status, days }: VendorFilters): number {
  return Number(status !== ANY_STATUS) + Number(days.from !== undefined || days.to !== undefined);
}

/**
 * Why the days cannot be asked about, in words for under the field; undefined when they can, or when there are
 * none.
 *
 * @example
 * vendorDaysError({ from: "2027-04-22" }); // "Give the last day too"
 */
export function vendorDaysError({ from, to }: DateRange): string | undefined {
  if (from === undefined && to === undefined) return undefined;
  const asked = vendorListQuery.safeParse({ from, to });
  if (asked.success) return undefined;
  return asked.error.issues[0]?.message ?? `Ask about ${VENDOR_DAYS_MAX} days at most`;
}

/** What the server is asked for: the days only once both are given and it can answer about them. */
export function vendorsQuery(
  filters: VendorFilters,
  search: string,
): Omit<VendorsQuery, "categoryId" | "limit"> {
  const { status, days, onlyFree } = filters;
  const isAsking =
    days.from !== undefined && days.to !== undefined && vendorDaysError(days) === undefined;
  return {
    ...(search ? { search } : {}),
    ...(status === ANY_STATUS ? {} : { status }),
    ...(isAsking ? { from: days.from, to: days.to } : {}),
    ...(isAsking && onlyFree ? { leaveOut: "taken" as const } : {}),
  };
}
