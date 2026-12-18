/*
 * The destinations pages' words (PUB-04, W4). The destinations themselves come from the team's data
 * (D-241): those marked public, with the region the team enters, read through
 * `public-destinations.ts`. Photos stay placeholders until the media library supplies destination
 * photos; a showcase hotel shows its cover photo once one is marked public.
 */

/** The filter's value: every destination, or one region's. */
export type RegionFilter = "all" | string;

/**
 * The items a filter keeps, in their order: all of them, or those in the chosen region.
 *
 *   inRegion(cards, "South") // the cards whose region is South
 */
export function inRegion<T extends { readonly region: string | null }>(
  items: readonly T[],
  filter: RegionFilter,
): readonly T[] {
  return filter === "all" ? items : items.filter((item) => item.region === filter);
}

/** Where a destination's page lives on the site. */
export function destinationHref(slug: string): string {
  return `/destinations/${slug}`;
}

/** The enquiry form opened with the destination already written in (PUB-06 with it preselected). */
export function planDestinationHref(name: string): string {
  return `/contact?${new URLSearchParams({ destination: name }).toString()}`;
}

export const DESTINATIONS_COPY = {
  eyebrow: "Destinations",
  title: "Where",
  emphasis: "we plan.",
  filterLabel: "Filter destinations by region",
  all: "All",
  photo: (name: string) => `Destination photo · ${name}`,
  /** Read out when the filter changes; the grid itself says nothing on its own. */
  shown: (count: number, filter: RegionFilter) =>
    `${count} ${count === 1 ? "destination" : "destinations"}${filter === "all" ? "" : ` in ${filter}`}`,
  open: (name: string) => `${name}: see the destination`,
  empty:
    "Our destinations are on their way here. Tell us where you are thinking of, and we will plan it with you.",
  unavailable:
    "We could not load our destinations just now. Please try again in a moment, or tell us where you are thinking of.",
  enquire: "Tell us where",
} as const;

/** One destination's page (PUB-04's destination page). */
export const DESTINATION_COPY = {
  eyebrow: "Destination",
  back: "All destinations",
  bestSeason: "When to go",
  gettingThere: "Getting there",
  hotelsLabel: "Hotels we work with here",
  hotelPhoto: (name: string) => `Hotel photo · ${name}`,
  note: "Rates, rooms and venues are inside hotel discovery.",
  action: (name: string) => `Plan ${name} with AMPM`,
  title: (name: string) => `${name} · Destinations · AMPM`,
  description: (name: string) => `Destination weddings in ${name}, planned and run by AMPM.`,
} as const;
