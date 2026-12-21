import { FilterChip, Row, Select, Stack, type InputSize, type SelectOption } from "@ampm/ui";

import type { HotelListSort, HotelVenueSettingFilter } from "@ampm/core";

import type { HotelFilters } from "./hotels.format";

/** Star-rating options; "any" clears the filter. Hotels carry "3"/"4"/"5" (CP-04). */
const STAR_OPTIONS: readonly SelectOption<string>[] = [
  { value: "any", label: "Any rating" },
  { value: "5", label: "5-star" },
  { value: "4", label: "4-star" },
  { value: "3", label: "3-star" },
];

/** Minimum event capacity — a venue (banquet or reception) that seats at least this many (CP-04). */
const CAPACITY_OPTIONS: readonly SelectOption<string>[] = [
  { value: "any", label: "Any capacity" },
  { value: "200", label: "200+ guests" },
  { value: "500", label: "500+ guests" },
  { value: "1000", label: "1,000+ guests" },
];

/** Minimum hotel size — total rooms (accommodation) (CP-04). */
const ROOMS_OPTIONS: readonly SelectOption<string>[] = [
  { value: "any", label: "Any size" },
  { value: "50", label: "50+ rooms" },
  { value: "100", label: "100+ rooms" },
  { value: "150", label: "150+ rooms" },
];

/** A venue's setting: indoors, or open to the sky (a lawn, a terrace, a semi-open court) (CP-04). */
const VENUE_OPTIONS: readonly SelectOption<string>[] = [
  { value: "any", label: "Any venue" },
  { value: "indoor", label: "Indoor" },
  { value: "outdoor", label: "Outdoor" },
];

/**
 * The order (CP-04, W5 slice 5b): "any" leaves it to the API, the best match first for a search and by
 * name for a browse.
 */
const SORT_OPTIONS: readonly SelectOption<string>[] = [
  { value: "any", label: "Best match" },
  { value: "name", label: "Name, A to Z" },
  { value: "recently_verified", label: "Recently verified" },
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
function toMinimum(value: string): number | undefined {
  return value === "any" ? undefined : Number(value);
}

/** A minimum back to its choice: unset is "any". */
function fromMinimum(value: number | undefined): string {
  return value != null ? String(value) : "any";
}

/**
 * One refinement filter as a single choice: its options, the choice the filters hold, and the filters
 * after a new choice. The tablet and desktop selects and the phone's filter sheet read the same table.
 */
export interface HotelFilterField {
  readonly label: string;
  readonly testID: string;
  readonly options: readonly SelectOption<string>[];
  readonly valueOf: (filters: HotelFilters) => string;
  readonly apply: (filters: HotelFilters, next: string) => HotelFilters;
}

export const HOTEL_FILTER_FIELDS: readonly HotelFilterField[] = [
  {
    label: "Star rating",
    testID: "hotel-filter-star",
    options: STAR_OPTIONS,
    valueOf: (filters) => filters.star ?? "any",
    apply: (filters, next) => ({ ...filters, star: next === "any" ? undefined : next }),
  },
  {
    label: "Guest capacity",
    testID: "hotel-filter-capacity",
    options: CAPACITY_OPTIONS,
    valueOf: (filters) => fromMinimum(filters.minGuestCapacity),
    apply: (filters, next) => ({ ...filters, minGuestCapacity: toMinimum(next) }),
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
    valueOf: (filters) => filters.venueSetting ?? "any",
    apply: (filters, next) => ({ ...filters, venueSetting: toVenueSetting(next) }),
  },
  {
    label: "Sort",
    testID: "hotel-filter-sort",
    options: SORT_OPTIONS,
    valueOf: (filters) => (filters.sort && filters.sort !== "relevance" ? filters.sort : "any"),
    apply: (filters, next) => ({ ...filters, sort: toSort(next) }),
  },
];

export interface HotelFilterBarProps {
  readonly value: HotelFilters;
  readonly onChange: (next: HotelFilters) => void;
}

interface HotelFilterSelectProps extends HotelFilterBarProps {
  readonly field: HotelFilterField;
  /** `lg` beside the name search in the desktop pill, whose text field stands taller than a select. */
  readonly size?: InputSize | undefined;
}

/** One refinement filter as a Select that shares its row: "any" clears it. */
export function HotelFilterSelect({ field, value, onChange, size }: HotelFilterSelectProps) {
  return (
    <Select
      label={field.label}
      value={field.valueOf(value)}
      options={field.options}
      onChange={(next) => onChange(field.apply(value, next))}
      size={size}
      testID={field.testID}
      className="min-w-0 flex-1"
    />
  );
}

/** The verified-pricing toggle: a chip, on the phone's chip row, the tablet's filter stack and D5's chip row. */
export function VerifiedRatesChip({ value, onChange }: HotelFilterBarProps) {
  return (
    <FilterChip
      kind="filter"
      label="Verified rates only"
      icon="shield-check"
      selected={value.verifiedRatesOnly ?? false}
      onPress={() =>
        onChange({ ...value, verifiedRatesOnly: value.verifiedRatesOnly ? undefined : true })
      }
    />
  );
}

/** "Saved only": the account's own shortlist among the results (CP-04, W5 slice 5b). */
export function SavedOnlyChip({ value, onChange }: HotelFilterBarProps) {
  return (
    <FilterChip
      kind="filter"
      label="Saved only"
      icon="heart"
      selected={value.savedOnly ?? false}
      onPress={() => onChange({ ...value, savedOnly: value.savedOnly ? undefined : true })}
      testID="hotel-filter-saved"
    />
  );
}

/**
 * The discovery refinement filters on a tablet (CP-04, feature 9.4): star rating, event capacity, hotel
 * size and verified-rates-only, live-applied over the destination/name search. Each Select's "any" row
 * clears its filter; the chip toggles verified pricing. The backend still narrows within the account's
 * reach. A phone puts the selects behind `HotelFiltersButton`; a desktop puts them in `HotelSearchPill`.
 *
 *   <HotelFilterBar value={filters} onChange={setFilters} />
 */
export function HotelFilterBar({
  value,
  onChange,
  withSaved = false,
}: HotelFilterBarProps & {
  /** The "Saved only" chip, for an account that keeps a shortlist. */
  readonly withSaved?: boolean;
}) {
  return (
    <Stack gap={2}>
      <Row gap={2} wrap>
        {HOTEL_FILTER_FIELDS.map((field) => (
          <HotelFilterSelect key={field.testID} field={field} value={value} onChange={onChange} />
        ))}
      </Row>
      <Row gap={2} wrap>
        <VerifiedRatesChip value={value} onChange={onChange} />
        {withSaved ? <SavedOnlyChip value={value} onChange={onChange} /> : null}
      </Row>
    </Stack>
  );
}
