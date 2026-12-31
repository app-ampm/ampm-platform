/*
 * The destinations pages' words (PUB-04, the boards AsDestinations and AsDest). The destinations themselves come from the
 * team's data (D-241): those marked public, with the region the team enters, read through `public-destinations.ts`. Each
 * has the kit's photograph for its place; a showcase hotel shows its cover photo once one is marked public.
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

/** Names as a sentence lists them: "A", "A and B", "A, B and C". */
export function listNames(names: readonly string[]): string {
  const last = names.at(-1) ?? "";
  return names.length < 2 ? last : `${names.slice(0, -1).join(", ")} and ${last}`;
}

export const DESTINATIONS_COPY = {
  title: "Curated destinations. Considered decisions.",
  lead: "We recommend a place for how it works as well as how it looks: rooms, access, weather and venues.",
  placesLabel: "The places",
  see: (name: string) => `See ${name}`,
  filterLabel: "Filter destinations by region",
  all: "All",
  /** Read out when the filter changes; the pictures themselves say nothing on their own. */
  shown: (count: number, filter: RegionFilter) =>
    `${count} ${count === 1 ? "destination" : "destinations"}${filter === "all" ? "" : ` in ${filter}`}`,
  compareTitle: "How they compare.",
  destination: "Destination",
  empty:
    "Our destinations are on their way here. Tell us where you are thinking of, and we will plan it with you.",
  unavailable:
    "We could not load our destinations just now. Please try again in a moment, or tell us where you are thinking of.",
  enquire: "Tell us where",
  closingTitle: "Somewhere else in mind?",
  closingText: "Tell us the place and we’ll study what it can hold.",
  closingAction: "Ask about a destination",
} as const;

/** One destination's page (PUB-04's destination page). */
export const DESTINATION_COPY = {
  factsTitle: "Good to know",
  bestSeason: "Best months",
  gettingThere: "Getting there",
  hotelsTitle: "Hotels we work with here",
  hotelPhoto: (name: string) => `Hotel photo of ${name}`,
  seeTitle: "See the hotels here",
  /** Under it, from the hotels AMPM shows there. */
  seeText: (names: readonly string[]) =>
    `${names.length > 0 ? `We work here with ${listNames(names)}. ` : ""}Rooms, venues and rates are in AMPMverse.`,
  seeHotels: "See the hotels",
  action: (name: string) => `Plan ${name} with AMPM`,
  others: "All destinations",
  title: (name: string) => `${name} · Destinations · AMPM`,
  description: (name: string) => `Destination weddings in ${name}, planned and run by AMPM.`,
} as const;
