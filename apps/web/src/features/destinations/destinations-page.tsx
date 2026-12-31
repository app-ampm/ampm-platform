import type { PublicDestinationCard, PublicDestinationView } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";

import {
  ButtonLink,
  ClosingBand,
  ENQUIRY_HREF,
  PhotoOpening,
  SectionHeading,
} from "@/components/site";

import { CompareSection } from "./compare-section";
import { destinationItems } from "./destination-tiles";
import { DestinationsBrowser } from "./destinations-browser";
import { DESTINATIONS_COPY as COPY } from "./destinations-content";
import { DESTINATIONS_CTA_HEADING_ID, DESTINATIONS_HEADING_ID } from "./destinations-ids";
import { regionsOf } from "./public-destinations";

export interface DestinationsPageProps {
  /** The destinations the team marks public, or null when the API could not say. */
  readonly destinations: readonly PublicDestinationCard[] | null;
  /** What the team wrote about each, for the comparison; those that could not be read are missing. */
  readonly details?: readonly PublicDestinationView[] | undefined;
}

/** The line under the heading: what the places are, or why none is shown. */
function leadOf(destinations: DestinationsPageProps["destinations"]): string {
  if (destinations === null) return COPY.unavailable;
  return destinations.length === 0 ? COPY.empty : COPY.lead;
}

/**
 * PUB-04, the destinations page (AsDestinations, D-241): every destination the team marks public, the first one large and
 * each opening its own page, and how they compare. With none to show, the enquiry is still open.
 */
export function DestinationsPage({ destinations, details = [] }: DestinationsPageProps) {
  const isShown = destinations !== null && destinations.length > 0;
  return (
    <>
      <PhotoOpening
        photo="tree"
        frame={{ left: 50, top: 55 }}
        headingId={DESTINATIONS_HEADING_ID}
        heading={
          <SectionHeading as="h1" id={DESTINATIONS_HEADING_ID} className="max-w-4xl">
            {COPY.title}
          </SectionHeading>
        }
      >
        <p className={cn(textStyles({ tone: "body" }), "text-lg lg:text-lg")}>
          {leadOf(destinations)}
        </p>
        {isShown ? null : (
          <ButtonLink href={ENQUIRY_HREF} size="lg">
            {COPY.enquire}
          </ButtonLink>
        )}
      </PhotoOpening>
      {isShown ? (
        <DestinationsBrowser
          items={destinationItems(destinations)}
          regions={regionsOf(destinations)}
        />
      ) : null}
      <CompareSection places={details} />
      <ClosingBand
        headingId={DESTINATIONS_CTA_HEADING_ID}
        title={COPY.closingTitle}
        body={COPY.closingText}
        action={{ label: COPY.closingAction, href: ENQUIRY_HREF }}
        photo="hero"
        frame={{ left: 40, top: 50 }}
      />
    </>
  );
}
