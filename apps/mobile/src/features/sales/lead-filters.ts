import type { LeadListQuery } from "@ampm/core";

/*
 * The pipeline's filters (TW-10, D-234): owner, source, destination and the wedding dates, plus the
 * New chip the address carries. Pure: the screen holds the state; this turns it into the list query.
 */

/** "any" and "unassigned" are fixed choices; "me" is the signed-in user; anything else is a user id. */
export type OwnerFilter = string;
export const OWNER_ANY = "any";
export const OWNER_ME = "me";
export const OWNER_UNASSIGNED = "unassigned";

export const ANY = "any";

export interface LeadFilters {
  readonly owner: OwnerFilter;
  /** A source key, or ANY. */
  readonly source: string;
  /** A destination id, or ANY. */
  readonly destination: string;
  /** Tentative wedding dates overlapping this range (YYYY-MM-DD bounds); empty is any dates. */
  readonly wedding: { readonly from?: string | undefined; readonly to?: string | undefined };
}

export const NO_LEAD_FILTERS: LeadFilters = {
  owner: OWNER_ANY,
  source: ANY,
  destination: ANY,
  wedding: {},
};

/** How many filters narrow the list (the New chip is counted apart). */
export function activeFilterCount(filters: LeadFilters): number {
  return [
    filters.owner !== OWNER_ANY,
    filters.source !== ANY,
    filters.destination !== ANY,
    Boolean(filters.wedding.from || filters.wedding.to),
  ].filter(Boolean).length;
}

function ownerQuery(owner: OwnerFilter, meId: string | undefined): Partial<LeadListQuery> {
  if (owner === OWNER_ANY) return {};
  if (owner === OWNER_UNASSIGNED) return { unassigned: "true" };
  if (owner === OWNER_ME) return meId ? { ownerUserId: meId } : {};
  return { ownerUserId: owner };
}

/**
 * The list query for the filters; `onlyNew` keeps the leads still at New.
 *
 * @example
 * leadListFilters({ ...NO_LEAD_FILTERS, owner: OWNER_UNASSIGNED }, me.id, false); // { unassigned: "true" }
 */
export function leadListFilters(
  filters: LeadFilters,
  meId: string | undefined,
  onlyNew: boolean,
): Partial<LeadListQuery> {
  return {
    ...(onlyNew ? { status: "new" as const } : {}),
    ...ownerQuery(filters.owner, meId),
    ...(filters.source !== ANY ? { source: filters.source } : {}),
    ...(filters.destination !== ANY ? { destinationId: filters.destination } : {}),
    ...(filters.wedding.from ? { weddingFrom: filters.wedding.from } : {}),
    ...(filters.wedding.to ? { weddingTo: filters.wedding.to } : {}),
  };
}
