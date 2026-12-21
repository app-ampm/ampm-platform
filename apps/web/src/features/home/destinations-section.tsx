import type { PublicDestinationCard } from "@ampm/core";

import { Band, SectionIntro } from "@/components/site";
import { DestinationGrid } from "@/features/destinations/destination-grid";
import { destinationItems } from "@/features/destinations/destination-items";
import { DESTINATIONS_COPY } from "@/features/destinations/destinations-content";

import { HOME_DESTINATION_COUNT } from "./home-content";
import { DESTINATIONS_HEADING_ID } from "./home-ids";

/**
 * Where AMPM plans: the first six destinations the team marks public (D-241), with the link to all of
 * them. Left out while there are none, or while the API cannot say.
 */
export function DestinationsSection({
  destinations,
}: {
  readonly destinations: readonly PublicDestinationCard[] | null;
}) {
  if (!destinations || destinations.length === 0) return null;
  return (
    <Band ground="paper" labelledBy={DESTINATIONS_HEADING_ID}>
      <SectionIntro
        title="Where we plan"
        headingId={DESTINATIONS_HEADING_ID}
        action={{ href: "/destinations", label: DESTINATIONS_COPY.seeAll(destinations.length) }}
      >
        <DestinationGrid items={destinationItems(destinations.slice(0, HOME_DESTINATION_COUNT))} />
      </SectionIntro>
    </Band>
  );
}
