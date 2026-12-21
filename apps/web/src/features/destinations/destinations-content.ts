/*
 * The destinations pages' words (PUB-04, the boards Web-Destinations and WebM-Destinations). The
 * destinations themselves come from the team's data (D-241): those marked public, with the region the
 * team enters, read through `public-destinations.ts`. Each has a drawing until AMPM has cleared
 * photographs; a showcase hotel shows its cover photo once one is marked public.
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

const NUMBER_WORDS = [
  "No",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
] as const;

/** A count as a heading says it: in words up to twelve, then in figures. */
function countWord(count: number): string {
  return NUMBER_WORDS[count] ?? String(count);
}

/** Names as a sentence lists them: "A", "A and B", "A, B and C". */
export function listNames(names: readonly string[]): string {
  const last = names.at(-1) ?? "";
  return names.length < 2 ? last : `${names.slice(0, -1).join(", ")} and ${last}`;
}

export const DESTINATIONS_COPY = {
  title: "Where we plan",
  lead: "Lakes, forts, beaches, backwaters and hills: the places in India where AMPM plans destination weddings.",
  /** The heading over every destination, counted from the data. */
  count: (total: number) => `${countWord(total)} ${total === 1 ? "place" : "places"} we know well`,
  /** The home page's link to the rest. */
  seeAll: (total: number) =>
    total === 1 ? "See the destination" : `All ${countWord(total).toLowerCase()} destinations`,
  filterLabel: "Filter destinations by region",
  all: "All",
  /** Read out when the filter changes; the grid itself says nothing on its own. */
  shown: (count: number, filter: RegionFilter) =>
    `${count} ${count === 1 ? "destination" : "destinations"}${filter === "all" ? "" : ` in ${filter}`}`,
  note: "Rates, rooms and venues are inside hotel discovery.",
  empty:
    "Our destinations are on their way here. Tell us where you are thinking of, and we will plan it with you.",
  unavailable:
    "We could not load our destinations just now. Please try again in a moment, or tell us where you are thinking of.",
  enquire: "Tell us where",
} as const;

/** One destination's page (PUB-04's destination page). */
export const DESTINATION_COPY = {
  detailsLabel: "Before you go",
  bestSeason: "When to go",
  gettingThere: "Getting there",
  hotelsLabel: "Hotels we work with here",
  /** The line under the place's description, from the hotels AMPM shows there. */
  hotelsLine: (names: readonly string[]) => `We work here with ${listNames(names)}.`,
  hotelPhoto: (name: string) => `Hotel photo of ${name}`,
  action: (name: string) => `Plan ${name} with AMPM`,
  title: (name: string) => `${name} · Destinations · AMPM`,
  description: (name: string) => `Destination weddings in ${name}, planned and run by AMPM.`,
} as const;
