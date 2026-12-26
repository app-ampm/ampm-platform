import {
  hotelStaffFreshness,
  hotelStatus,
  type HotelStaffFreshness,
  type HotelStaffListQuery,
} from "@ampm/core";

/** The pickers' "no filter" value. */
export const ANY = "any";

/** The `freshness` search param as the address has it; null and nothing are both none. */
export type FreshnessParam = string | string[] | null | undefined;

/** The catalogue's filters beside the freshness, which lives in the address (`?freshness=`). */
export interface CatalogueFilters {
  readonly destinationId: string;
  readonly status: string;
  /** The words in the search, "" for none. */
  readonly words: string;
}

export const NO_CATALOGUE_FILTERS: CatalogueFilters = {
  destinationId: ANY,
  status: ANY,
  words: "",
};

/** The freshness chips in the order the page shows them, after "All". */
export const FRESHNESS_ORDER: readonly HotelStaffFreshness[] = [
  "current",
  "stale",
  "any_stale",
  "never_verified",
];

/** Each freshness chip's label and what it means (TW-21; D-233 old rates, D-235 the field groups). */
export const FRESHNESS_LABELS: Record<HotelStaffFreshness, { label: string; note: string }> = {
  current: {
    label: "All checked",
    note: "Checked at least once, with nothing past the age at which we check again.",
  },
  stale: {
    label: "Old rates",
    note: "Active hotels with a rate card past the age at which we check again.",
  },
  any_stale: {
    label: "Something to check",
    note: "Hotels where the last check of something, such as rooms or rates, is too old.",
  },
  never_verified: {
    label: "Never checked",
    note: "Hotels nobody has checked yet.",
  },
};

export const STATUS_LABELS = { draft: "Draft", active: "Active", inactive: "Inactive" } as const;

/**
 * The freshness the address asks for (`/hotels-admin?freshness=stale`, the dashboard's hotel card), or
 * null for any other value or none.
 *
 * @example
 * parseFreshness(["any_stale"]); // "any_stale"
 */
export function parseFreshness(param: FreshnessParam): HotelStaffFreshness | null {
  const parsed = hotelStaffFreshness.safeParse(Array.isArray(param) ? param[0] : param);
  return parsed.success ? parsed.data : null;
}

/**
 * What the catalogue asks the API for. Old rates without a chosen status counts active hotels only, as
 * the dashboard's card does.
 */
export function catalogueQuery(
  filters: CatalogueFilters,
  freshness: HotelStaffFreshness | null,
): Partial<HotelStaffListQuery> {
  const status = hotelStatus.safeParse(filters.status);
  return {
    ...(filters.words !== "" ? { q: filters.words } : {}),
    ...(filters.destinationId !== ANY ? { destinationId: filters.destinationId } : {}),
    ...(status.success ? { status: status.data } : {}),
    ...(freshness ? { freshness } : {}),
    ...(freshness === "stale" && !status.success ? { status: "active" as const } : {}),
  };
}

/** How many filters are set, the freshness and the search included. */
export function catalogueFilterCount(
  filters: CatalogueFilters,
  freshness: HotelStaffFreshness | null,
): number {
  return [
    filters.destinationId !== ANY,
    filters.status !== ANY,
    filters.words !== "",
    freshness !== null,
  ].filter(Boolean).length;
}
