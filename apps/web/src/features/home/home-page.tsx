import type { PublicDestinationCard } from "@ampm/core";

import { ClosingBand } from "@/components/site";

import { DestinationsSection } from "./destinations-section";
import { FunctionsSection } from "./functions-section";
import { Hero } from "./hero";
import { FINAL_CTA_HEADING_ID } from "./home-ids";
import { PromisesSection } from "./promises-section";
import { StagesSection } from "./stages-section";

export interface HomePageProps {
  /** The destinations the team marks public (D-241), or null when the API could not say. */
  readonly destinations: readonly PublicDestinationCard[] | null;
}

/**
 * PUB-01, the home page (Web-Home, WebM-Home): the palace at night, the three stages, the four functions
 * in their colours, what AMPM holds itself to, the destinations and the closing band.
 */
export function HomePage({ destinations }: HomePageProps) {
  return (
    <>
      <Hero />
      <StagesSection />
      <FunctionsSection />
      <PromisesSection />
      <DestinationsSection destinations={destinations} />
      <ClosingBand headingId={FINAL_CTA_HEADING_ID} />
    </>
  );
}
