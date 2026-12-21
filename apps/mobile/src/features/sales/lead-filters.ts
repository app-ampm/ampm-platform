import type { LeadListQuery } from "@ampm/core";

/*
 * The leads' filters (TW-10, D-234): owner, source, destination and the wedding dates, plus the New
 * view the address carries and the words of the search. Pure: the screen holds the state; this turns it into the list query.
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

/** The ways to look at the leads, as chips over them: one is on, unless one colleague's are picked. */
export type LeadsView = "everyone" | "new" | "mine" | "call" | "unowned";

const OWNER_OF_VIEW: Record<LeadsView, OwnerFilter> = {
  everyone: OWNER_ANY,
  new: OWNER_ANY,
  mine: OWNER_ME,
  call: OWNER_ANY,
  unowned: OWNER_UNASSIGNED,
};

/** The owner filter a view stands for; "Needs a call" and "New" look across every owner. */
export function ownerOfView(view: LeadsView): OwnerFilter {
  return OWNER_OF_VIEW[view];
}

/** The view that is on, or null while the filters pick out one colleague's leads. */
export function viewOf(owner: OwnerFilter, onlyNew: boolean, onlyDue: boolean): LeadsView | null {
  if (onlyNew) return "new";
  if (onlyDue) return "call";
  if (owner === OWNER_ANY) return "everyone";
  if (owner === OWNER_ME) return "mine";
  return owner === OWNER_UNASSIGNED ? "unowned" : null;
}

const OWNER_VIEWS: readonly OwnerFilter[] = [OWNER_ANY, OWNER_ME, OWNER_UNASSIGNED];

/** How many filters narrow the list; the owners a chip stands for are counted apart. */
export function activeFilterCount(filters: LeadFilters): number {
  return [
    !OWNER_VIEWS.includes(filters.owner),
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
 * The list query for the filters; `onlyNew` keeps the leads still at New, `words` those that match.
 *
 * @example
 * leadListFilters({ ...NO_LEAD_FILTERS, owner: OWNER_UNASSIGNED }, me.id, false); // { unassigned: "true" }
 */
export function leadListFilters(
  filters: LeadFilters,
  meId: string | undefined,
  onlyNew: boolean,
  words = "",
): Partial<LeadListQuery> {
  return {
    ...(words ? { q: words } : {}),
    ...(onlyNew ? { status: "new" as const } : {}),
    ...ownerQuery(filters.owner, meId),
    ...(filters.source !== ANY ? { source: filters.source } : {}),
    ...(filters.destination !== ANY ? { destinationId: filters.destination } : {}),
    ...(filters.wedding.from ? { weddingFrom: filters.wedding.from } : {}),
    ...(filters.wedding.to ? { weddingTo: filters.wedding.to } : {}),
  };
}
