import type { PublicDestinationCard } from "@ampm/core";

import { ButtonLink, ClosingBand, ENQUIRY_HREF } from "@/components/site";

import { destinationItems } from "./destination-items";
import { DestinationsBrowser } from "./destinations-browser";
import { DESTINATIONS_COPY } from "./destinations-content";
import { DESTINATIONS_CTA_HEADING_ID, DESTINATIONS_HEADING_ID } from "./destinations-ids";
import { PlaceOpening } from "./place-opening";
import { regionsOf } from "./public-destinations";

export interface DestinationsPageProps {
  /** The destinations the team marks public, or null when the API could not say. */
  readonly destinations: readonly PublicDestinationCard[] | null;
}

/** The line under the heading: what the places are, or why none is shown. */
function leadOf(destinations: DestinationsPageProps["destinations"]): string {
  if (destinations === null) return DESTINATIONS_COPY.unavailable;
  return destinations.length === 0 ? DESTINATIONS_COPY.empty : DESTINATIONS_COPY.lead;
}

/**
 * PUB-04, the destinations page (Web-Destinations, D-241): where AMPM plans, then a card for every
 * destination the team marks public, each opening its own page. With none to show, the enquiry is still
 * open.
 */
export function DestinationsPage({ destinations }: DestinationsPageProps) {
  return (
    <>
      <PlaceOpening
        headingId={DESTINATIONS_HEADING_ID}
        title={DESTINATIONS_COPY.title}
        lead={leadOf(destinations)}
        photo="tree"
        frame={{ left: 50, top: 55 }}
      >
        <ButtonLink href={ENQUIRY_HREF} size="xl" className="self-stretch md:self-start">
          {DESTINATIONS_COPY.enquire}
        </ButtonLink>
      </PlaceOpening>
      {destinations && destinations.length > 0 ? (
        <DestinationsBrowser
          items={destinationItems(destinations)}
          regions={regionsOf(destinations)}
        />
      ) : null}
      <ClosingBand
        headingId={DESTINATIONS_CTA_HEADING_ID}
        photo="hero"
        frame={{ left: 40, top: 50 }}
      />
    </>
  );
}
