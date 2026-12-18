import type { PublicDestinationCard } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";

import {
  ButtonLink,
  ENQUIRY_HREF,
  Eyebrow,
  GlowOrbs,
  SectionHeading,
  SiteContainer,
} from "@/components/site";

import { DestinationCard } from "./destination-card";
import { DestinationsBrowser } from "./destinations-browser";
import { DESTINATIONS_COPY } from "./destinations-content";
import { DESTINATIONS_HEADING_ID } from "./destinations-ids";
import { regionsOf } from "./public-destinations";

/** The page's eyebrow and its Gilda heading with the gold "we plan." (W4: 88 on a desktop). */
function DestinationsIntro() {
  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <Eyebrow size="md">{DESTINATIONS_COPY.eyebrow}</Eyebrow>
      <SectionHeading
        as="h1"
        id={DESTINATIONS_HEADING_ID}
        emphasis={DESTINATIONS_COPY.emphasis}
        className="text-5xl tracking-tight md:text-6xl xl:text-7xl"
      >
        {DESTINATIONS_COPY.title}
      </SectionHeading>
    </div>
  );
}

/** No destination to show: none marked public yet, or the API could not say; the enquiry is still open. */
function NoDestinations({ message }: { readonly message: string }) {
  return (
    <section aria-labelledby={DESTINATIONS_HEADING_ID} className="flex flex-col gap-8">
      <DestinationsIntro />
      <p className={cn(textStyles({ variant: "body", tone: "body" }), "max-w-xl text-lg")}>
        {message}
      </p>
      <ButtonLink href={ENQUIRY_HREF} size="lg" className="self-start">
        {DESTINATIONS_COPY.enquire}
      </ButtonLink>
    </section>
  );
}

export interface DestinationsPageProps {
  /** The destinations the team marks public, or null when the API could not say. */
  readonly destinations: readonly PublicDestinationCard[] | null;
}

/**
 * PUB-04, the destinations page (W4, D-241): the heading and the region pills, and a card for every
 * destination the team marks public, each opening its own page; under the page's glow. The cards render
 * on the server; only the filter runs in the browser.
 */
export function DestinationsPage({ destinations }: DestinationsPageProps) {
  return (
    <>
      <GlowOrbs />
      <SiteContainer className="gap-14 pb-14 pt-14 md:gap-24 md:pb-24 md:pt-28">
        {destinations === null || destinations.length === 0 ? (
          <NoDestinations
            message={
              destinations === null ? DESTINATIONS_COPY.unavailable : DESTINATIONS_COPY.empty
            }
          />
        ) : (
          <DestinationsBrowser
            intro={<DestinationsIntro />}
            regions={regionsOf(destinations)}
            cards={destinations.map((destination) => ({
              key: destination.slug,
              region: destination.region,
              card: <DestinationCard destination={destination} />,
            }))}
          />
        )}
      </SiteContainer>
    </>
  );
}
