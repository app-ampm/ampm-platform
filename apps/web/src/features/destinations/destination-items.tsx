import type { PublicDestinationCard } from "@ampm/core";

import { DestinationCard } from "./destination-card";
import type { DestinationItem } from "./destination-grid";

/**
 * The cards of a grid of destinations, rendered on the server.
 *
 *   destinationItems(destinations, "udaipur"); // Udaipur's card is the chosen one
 */
export function destinationItems(
  destinations: readonly PublicDestinationCard[],
  chosen?: string,
): readonly DestinationItem[] {
  return destinations.map((destination) => ({
    key: destination.slug,
    region: destination.region,
    card: <DestinationCard destination={destination} isChosen={destination.slug === chosen} />,
  }));
}
