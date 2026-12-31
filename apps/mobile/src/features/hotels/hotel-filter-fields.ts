import type { HotelListSort, HotelVenueSettingFilter } from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import type { HotelFilters } from "./hotels.format";
import { ANY, guestOptions } from "./search.format";

/** Star-rating options; "any" clears the filter. The API finds a rating however a hotel's is written (CP-04). */
const STAR_OPTIONS: readonly SelectOption<string>[] = [
  { value: ANY, label: "Any rating" },
  { value: "5", label: "5-star" },
  { value: "4", label: "4-star" },
  { value: "3", label: "3-star" },
];

/** Minimum hotel size: total rooms (CP-04). */
const ROOMS_OPTIONS: readonly SelectOption<string>[] = [
  { value: ANY, label: "Any size" },
  { value: "50", label: "50+ rooms" },
  { value: "100", label: "100+ rooms" },
  { value: "150", label: "150+ rooms" },
];

/** A venue's setting: indoors, or open to the sky (a lawn, a terrace, a semi-open court) (CP-04). */
const VENUE_OPTIONS: readonly SelectOption<string>[] = [
  { value: ANY, label: "Any venue" },
  { value: "indoor", label: "Indoor" },
  { value: "outdoor", label: "Outdoor" },
];

/** The order (W5 slice 5b): "any" leaves it to the API, the best match first, or by name for a browse. */
const SORT_OPTIONS: readonly SelectOption<string>[] = [
  { value: ANY, label: "Best fit first" },
  { value: "name", label: "Name, A to Z" },
  { value: "recently_verified", label: "Newest rates first" },
];

/** A choice back to a venue setting: one of the two, else none. */
function toVenueSetting(value: string): HotelVenueSettingFilter | undefined {
  if (value === "indoor") return "indoor";
  return value === "outdoor" ? "outdoor" : undefined;
}

/** A choice back to an order: one the API knows, else its own default. */
function toSort(value: string): HotelListSort | undefined {
  if (value === "name") return "name";
  return value === "recently_verified" ? "recently_verified" : undefined;
}

/** A choice back to a filter minimum: "any" clears it, else the parsed count. */
export function toMinimum(value: string): number | undefined {
  return value === ANY ? undefined : Number(value);
}

/** A minimum back to its choice: unset is "any". */
export function fromMinimum(value: number | undefined): string {
  return value != null ? String(value) : ANY;
}

/** One filter as a single choice: its options, the one the filters hold, and the filters after a new one. */
export interface HotelFilterField {
  readonly label: string;
  readonly testID: string;
  readonly options: readonly SelectOption<string>[];
  readonly valueOf: (filters: HotelFilters) => string;
  readonly apply: (filters: HotelFilters, next: string) => HotelFilters;
}

/** The guests' field, with the number the client told AMPM among its choices. */
export function guestField(told: number | null): HotelFilterField {
  return {
    label: "Guests",
    testID: "hotel-filter-capacity",
    options: guestOptions(told),
    valueOf: (filters) => fromMinimum(filters.minGuestCapacity),
    apply: (filters, next) => ({ ...filters, minGuestCapacity: toMinimum(next) }),
  };
}

const SORT_FIELD: HotelFilterField = {
  label: "Order",
  testID: "hotel-filter-sort",
  options: SORT_OPTIONS,
  valueOf: (filters) => (filters.sort && filters.sort !== "relevance" ? filters.sort : ANY),
  apply: (filters, next) => ({ ...filters, sort: toSort(next) }),
};

/** The filters behind "More filters" on every window; the guests' field joins them on a phone. */
export const MORE_FILTERS: readonly HotelFilterField[] = [
  {
    label: "Star rating",
    testID: "hotel-filter-star",
    options: STAR_OPTIONS,
    valueOf: (filters) => filters.star ?? ANY,
    apply: (filters, next) => ({ ...filters, star: next === ANY ? undefined : next }),
  },
  {
    label: "Hotel size",
    testID: "hotel-filter-rooms",
    options: ROOMS_OPTIONS,
    valueOf: (filters) => fromMinimum(filters.minRooms),
    apply: (filters, next) => ({ ...filters, minRooms: toMinimum(next) }),
  },
  {
    label: "Venue",
    testID: "hotel-filter-venue",
    options: VENUE_OPTIONS,
    valueOf: (filters) => filters.venueSetting ?? ANY,
    apply: (filters, next) => ({ ...filters, venueSetting: toVenueSetting(next) }),
  },
  SORT_FIELD,
];

/**
 * The order as the page says it, after how many there are: "A to Z". The API ranks a search only by the name typed in
 * it, so without one its own order is the alphabet's.
 */
export function orderWords(filters: HotelFilters, name: string): string {
  if (filters.sort === "recently_verified") return "newest rates first";
  return filters.sort !== "name" && name.trim() ? "best match first" : "A to Z";
}
