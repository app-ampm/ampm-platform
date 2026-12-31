import type { PublicDestinationCard } from "@ampm/core";

import { ARTICLES, areInsightsReady } from "@/features/insights/articles";
import { isOurWorkReady } from "@/features/our-work/case-studies";

import { DestinationsSection } from "./destinations-section";
import { Hero } from "./hero";
import { InsightsSection } from "./insights-section";
import { PropertySection } from "./property-section";
import { ServicesStrip } from "./services-strip";
import { StartSection } from "./start-section";
import { VerseSection } from "./verse-section";
import { WorkSection } from "./work-section";

export interface HomePageProps {
  /** The destinations the team marks public (D-241), or null when the API could not say. */
  readonly destinations: readonly PublicDestinationCard[] | null;
}

/**
 * PUB-01, the home page (Main): who AMPM is, its six services, the hotel consultancy, the platform, the places, and the
 * start of a conversation. A wedding AMPM ran and its articles stand before the end once there are real ones.
 */
export function HomePage({ destinations }: HomePageProps) {
  return (
    <>
      <Hero />
      <ServicesStrip />
      <PropertySection />
      <VerseSection />
      <DestinationsSection destinations={destinations} />
      {isOurWorkReady ? <WorkSection /> : null}
      {areInsightsReady ? <InsightsSection articles={ARTICLES} /> : null}
      <StartSection />
    </>
  );
}
