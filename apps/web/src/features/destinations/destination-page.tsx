import type { PublicDestinationView } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";

import {
  Band,
  ClosingBand,
  DESTINATIONS_HREF,
  Photo,
  PhotoOpening,
  RuledRows,
  SectionHeading,
  placePhoto,
  type RuledRow,
} from "@/components/site";

import { DestinationHotels, SeeTheHotels } from "./destination-hotels";
import { DESTINATION_COPY as COPY, planDestinationHref } from "./destinations-content";
import {
  DESTINATIONS_CTA_HEADING_ID,
  DESTINATION_FACTS_ID,
  DESTINATION_HEADING_ID,
} from "./destinations-ids";

export interface DestinationPageProps {
  readonly destination: PublicDestinationView;
}

/** When to go and how to get there, each only when the team has written it. */
function factsOf({ bestSeason, gettingThere }: PublicDestinationView): readonly RuledRow[] {
  return [
    ...(bestSeason ? [{ title: COPY.bestSeason, children: bestSeason }] : []),
    ...(gettingThere ? [{ title: COPY.gettingThere, children: gettingThere }] : []),
  ];
}

function GoodToKnow({ facts }: { readonly facts: readonly RuledRow[] }) {
  if (facts.length === 0) return null;
  return (
    <Band labelledBy={DESTINATION_FACTS_ID} className="gap-8 md:gap-10 xl:py-21">
      <SectionHeading id={DESTINATION_FACTS_ID}>{COPY.factsTitle}</SectionHeading>
      <RuledRows rows={facts} />
    </Band>
  );
}

/** Two photographs of an evening beside each other, for the eye alone. */
function Evenings() {
  return (
    <div className="flex flex-col gap-2 lg:flex-row">
      <Photo
        name="mandap"
        frame={{ left: 40, top: 50 }}
        sizes="(min-width: 1024px) 60vw, 100vw"
        className="h-72 md:h-112 lg:h-120 lg:w-3/5"
      />
      <Photo
        name="pavilion2"
        frame={{ left: 26, top: 50 }}
        sizes="(min-width: 1024px) 40vw, 100vw"
        className="h-72 md:h-112 lg:h-120 lg:w-2/5"
      />
    </div>
  );
}

/**
 * One destination's page (PUB-04, AsDest, D-241): the place and what it gives a wedding, what the team has written about
 * it, the hotels AMPM works with there, and the enquiry with the place written in.
 */
export function DestinationPage({ destination }: DestinationPageProps) {
  const { name, description, hotels } = destination;
  return (
    <>
      <PhotoOpening
        photo={placePhoto(name)}
        headingId={DESTINATION_HEADING_ID}
        heading={
          <SectionHeading as="h1" id={DESTINATION_HEADING_ID}>
            {name}
          </SectionHeading>
        }
      >
        {description ? (
          <p className={cn(textStyles({ tone: "body" }), "text-lg lg:text-lg")}>{description}</p>
        ) : null}
      </PhotoOpening>
      <DestinationHotels hotels={hotels} />
      <GoodToKnow facts={factsOf(destination)} />
      <Evenings />
      <SeeTheHotels hotels={hotels} />
      <ClosingBand
        headingId={DESTINATIONS_CTA_HEADING_ID}
        action={{ label: COPY.action(name), href: planDestinationHref(name) }}
        second={{ label: COPY.others, href: DESTINATIONS_HREF }}
      />
    </>
  );
}
