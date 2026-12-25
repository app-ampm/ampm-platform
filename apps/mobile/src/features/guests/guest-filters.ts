import type { GuestsQuery } from "@ampm/api-client";
import type { DietaryPreference, GuestSource, GuestsMatching } from "@ampm/core";

/* What the list of guests is narrowed to (TW-50), and what of it the server is asked. */

/** Any of them, as a picker's choice. */
export const ANY = "any";

export interface GuestFilters {
  /** One of AMPM's guest groups. */
  readonly tier: string;
  readonly food: DietaryPreference | typeof ANY;
  readonly source: GuestSource | typeof ANY;
  /** Asked to this function. */
  readonly functionId: string;
}

export const NO_GUEST_FILTERS: GuestFilters = {
  tier: ANY,
  food: ANY,
  source: ANY,
  functionId: ANY,
};

export type GuestSort = NonNullable<GuestsQuery["sort"]>;

/** How many of them are on. */
export const guestFilterCount = (filters: GuestFilters): number =>
  Object.values(filters).filter((value) => value !== ANY).length;

const chosen = <Value extends string>(value: Value | typeof ANY): Value | undefined =>
  value === ANY ? undefined : (value as Value);

/**
 * What the server is asked for: only what is on.
 *
 * @example
 * guestsMatchingOf({ ...NO_GUEST_FILTERS, food: "jain" }, ""); // { dietaryPreference: "jain" }
 */
export function guestsMatchingOf(filters: GuestFilters, search: string): GuestsMatching {
  const tier = chosen(filters.tier);
  const dietaryPreference = chosen(filters.food);
  const source = chosen(filters.source);
  const functionId = chosen(filters.functionId);
  return {
    ...(search ? { search } : {}),
    ...(tier ? { tier } : {}),
    ...(dietaryPreference ? { dietaryPreference } : {}),
    ...(source ? { source } : {}),
    ...(functionId ? { functionId } : {}),
  };
}
