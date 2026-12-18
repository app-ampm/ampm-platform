import {
  hotelStaffFreshness,
  hotelStatus,
  type HotelStaffFreshness,
  type HotelStaffListQuery,
} from "@ampm/core";

/** The pickers' "no filter" value. */
export const ANY = "any";

type Param = string | string[] | undefined;

/** The catalogue's filters beside the freshness, which lives in the address (`?freshness=`). */
export interface CatalogueFilters {
  readonly destinationId: string;
  readonly status: string;
}

export const NO_CATALOGUE_FILTERS: CatalogueFilters = { destinationId: ANY, status: ANY };

/** Each freshness filter's label and what it means (TW-21; D-233 stale rates, D-235 the groups). */
export const FRESHNESS_LABELS: Record<HotelStaffFreshness, { label: string; note: string }> = {
  current: {
    label: "All checks current",
    note: "Hotels verified at least once, with no field group past its verification age.",
  },
  any_stale: {
    label: "Something stale",
    note: "Hotels with a field group whose latest verification is past its age.",
  },
  never_verified: {
    label: "Never verified",
    note: "Hotels with no verification recorded yet.",
  },
  stale: {
    label: "Stale rates",
    note: "Active hotels with a rate card past its verification age.",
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
export function parseFreshness(param: Param): HotelStaffFreshness | null {
  const parsed = hotelStaffFreshness.safeParse(Array.isArray(param) ? param[0] : param);
  return parsed.success ? parsed.data : null;
}

/**
 * What the catalogue asks the API for. Stale rates without a chosen status counts active hotels only,
 * as the dashboard's card does.
 */
export function catalogueQuery(
  filters: CatalogueFilters,
  freshness: HotelStaffFreshness | null,
): Partial<HotelStaffListQuery> {
  const status = hotelStatus.safeParse(filters.status);
  return {
    ...(filters.destinationId !== ANY ? { destinationId: filters.destinationId } : {}),
    ...(status.success ? { status: status.data } : {}),
    ...(freshness ? { freshness } : {}),
    ...(freshness === "stale" && !status.success ? { status: "active" as const } : {}),
  };
}

/** How many filters are set, the freshness included. */
export function catalogueFilterCount(
  filters: CatalogueFilters,
  freshness: HotelStaffFreshness | null,
): number {
  return [filters.destinationId !== ANY, filters.status !== ANY, freshness !== null].filter(Boolean)
    .length;
}
