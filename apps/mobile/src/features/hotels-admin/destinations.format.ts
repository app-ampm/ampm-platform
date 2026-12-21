import {
  capitalised,
  countWord,
  type DestinationListItemView,
  type DestinationView,
} from "@ampm/core";

import { hotelStatusLabel } from "./hotels-admin.format";

/* The words of the Destinations page (Admin-Destinations, TW-20). No fetching, no rules. */

/**
 * Where a destination is, as one line: its region, state and country, skipping blanks.
 *
 * @example
 * destinationPlace({ region: "Mewar", state: "Rajasthan", country: "India" }); // "Mewar, Rajasthan, India"
 */
export function destinationPlace(
  destination: Pick<DestinationView, "region" | "state" | "country">,
): string {
  return [destination.region, destination.state, destination.country]
    .filter((part): part is string => part !== null && part.trim() !== "")
    .join(", ");
}

/** How many hotels are filed under a destination, in words: "No hotels", "1 hotel", "12 hotels". */
export function hotelCountLabel(count: number): string {
  if (count === 0) return "No hotels yet";
  return `${count} ${count === 1 ? "hotel" : "hotels"}`;
}

/** A screen-reader summary of one destination: name, place, status, hotels. */
export function destinationRowSummary(destination: DestinationListItemView): string {
  return [
    destination.name,
    destinationPlace(destination),
    hotelStatusLabel(destination.status).toLowerCase(),
    hotelCountLabel(destination.hotelCount).toLowerCase(),
  ]
    .filter((part) => part !== "")
    .join(", ");
}

/** The page's title: "14 destinations", or "Destinations" until they load. */
export function destinationsTitle(destinations: readonly unknown[] | undefined): string {
  if (!destinations || destinations.length === 0) return "Destinations";
  return `${destinations.length} ${destinations.length === 1 ? "destination" : "destinations"}`;
}

/** How many the website lists: "Seven are on the website", "None is on the website yet". */
export function onWebsiteNote(
  destinations: readonly Pick<DestinationListItemView, "publicVisible">[] | undefined,
): string | undefined {
  if (!destinations || destinations.length === 0) return undefined;
  const shown = destinations.filter(({ publicVisible }) => publicVisible).length;
  if (shown === 0) return "None is on the website yet";
  if (shown === destinations.length) return "All are on the website";
  return `${capitalised(countWord(shown))} ${shown === 1 ? "is" : "are"} on the website`;
}

/** The places whose name, region or state holds the words; every place while there are none. */
export function searchDestinations(
  destinations: readonly DestinationListItemView[],
  words: string,
): readonly DestinationListItemView[] {
  const wanted = words.trim().toLowerCase();
  if (wanted === "") return destinations;
  return destinations.filter((destination) =>
    `${destination.name} ${destinationPlace(destination)}`.toLowerCase().includes(wanted),
  );
}
