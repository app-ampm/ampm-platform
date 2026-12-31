import { Band, ClosingBand } from "@/components/site";

import { AboutHero } from "./about-hero";
import { ABOUT_CTA_HEADING_ID } from "./about-ids";
import { PrinciplesList } from "./principles-list";
import { TeamSection } from "./team-section";

/**
 * PUB-05, the about page (Web-About, WebM-About): the story, the three principles and the team by role on
 * paper, and the closing band.
 */
export function AboutPage() {
  return (
    <>
      <AboutHero />
      <Band ground="paper" className="gap-13 md:gap-20 xl:gap-24">
        <PrinciplesList />
        <TeamSection />
      </Band>
      <ClosingBand headingId={ABOUT_CTA_HEADING_ID} photo="lake" frame={{ left: 80, top: 50 }} />
    </>
  );
}
