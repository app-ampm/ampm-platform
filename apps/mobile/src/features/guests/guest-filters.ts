import type { GuestsQuery } from "@ampm/api-client";
import {
  attendanceStatus,
  type AttendanceStatus,
  type DietaryPreference,
  type GuestSource,
  type GuestsMatching,
} from "@ampm/core";

/* What the list of guests is narrowed to (TW-50), and what of it the server is asked. */

/** Any of them, as a picker's choice. */
export const ANY = "any";

/** Somebody who has still to say, for at least one function. */
export const NO_ANSWER_YET = "no_response" satisfies AttendanceStatus;

export interface GuestFilters {
  /** One of AMPM's guest groups. */
  readonly tier: string;
  readonly food: DietaryPreference | typeof ANY;
  readonly source: GuestSource | typeof ANY;
  /** Asked to this function. */
  readonly functionId: string;
  /** What they answered: for that function, or for any when none is chosen. */
  readonly attendance: AttendanceStatus | typeof ANY;
}

export const NO_GUEST_FILTERS: GuestFilters = {
  tier: ANY,
  food: ANY,
  source: ANY,
  functionId: ANY,
  attendance: ANY,
};

export type GuestSort = NonNullable<GuestsQuery["sort"]>;

/** How many of them are on. */
export const guestFilterCount = (filters: GuestFilters): number =>
  Object.values(filters).filter((value) => value !== ANY).length;

const chosen = <Value extends string>(value: Value | typeof ANY): Value | undefined =>
  value === ANY ? undefined : (value as Value);

/** What an address may narrow the list to: a function, and what was answered for it. */
export interface GuestsNarrowed {
  readonly functionId?: string | undefined;
  readonly answer?: string | undefined;
}

/** The filters a page opens with, from its address; an answer there is none of leaves them as they were. */
export function filtersFrom({ functionId, answer }: GuestsNarrowed): GuestFilters {
  const attendance = attendanceStatus.safeParse(answer).data;
  return {
    ...NO_GUEST_FILTERS,
    ...(functionId ? { functionId } : {}),
    ...(attendance ? { attendance } : {}),
  };
}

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
  const attendance = chosen(filters.attendance);
  return {
    ...(search ? { search } : {}),
    ...(tier ? { tier } : {}),
    ...(dietaryPreference ? { dietaryPreference } : {}),
    ...(source ? { source } : {}),
    ...(functionId ? { functionId } : {}),
    ...(attendance ? { attendance } : {}),
  };
}
