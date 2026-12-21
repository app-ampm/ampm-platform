import type { PublicDestinationCard, PublicDestinationView } from "@ampm/core";
import { cn, sceneFor, textStyles } from "@ampm/ui/styles";

import { ButtonLink, ClosingBand } from "@/components/site";

import { DestinationDetails } from "./destination-details";
import { destinationItems } from "./destination-items";
import { DestinationsBrowser } from "./destinations-browser";
import { DESTINATION_COPY, planDestinationHref } from "./destinations-content";
import { DESTINATIONS_CTA_HEADING_ID, DESTINATION_HEADING_ID } from "./destinations-ids";
import { PlaceOpening } from "./place-opening";
import { regionsOf } from "./public-destinations";

export interface DestinationPageProps {
  readonly destination: PublicDestinationView;
  /** Every public destination, this one among them; null when the API could not say. */
  readonly all: readonly PublicDestinationCard[] | null;
}

/**
 * One destination's page (PUB-04, Web-Destinations, D-241): the place in its arch with what it gives a
 * wedding, the hotels AMPM works with there and the gold "Plan <name> with AMPM", which opens the enquiry
 * with the place written in; then what the team has written about it, and every other destination.
 */
export function DestinationPage({ destination, all }: DestinationPageProps) {
  const hotels = destination.hotels.map((hotel) => hotel.name);
  return (
    <>
      <PlaceOpening
        headingId={DESTINATION_HEADING_ID}
        title={destination.name}
        lead={destination.description}
        scene={sceneFor(destination.name)}
        place={destination.name}
      >
        {hotels.length > 0 ? (
          <p className={cn(textStyles({ tone: "muted" }), "md:max-w-lg md:text-lg")}>
            {DESTINATION_COPY.hotelsLine(hotels)}
          </p>
        ) : null}
        <ButtonLink
          href={planDestinationHref(destination.name)}
          size="xl"
          className="self-stretch md:self-start"
        >
          {DESTINATION_COPY.action(destination.name)}
        </ButtonLink>
      </PlaceOpening>
      <DestinationDetails destination={destination} />
      {all && all.length > 0 ? (
        <DestinationsBrowser
          items={destinationItems(all, destination.slug)}
          regions={regionsOf(all)}
        />
      ) : null}
      <ClosingBand headingId={DESTINATIONS_CTA_HEADING_ID} />
    </>
  );
}
