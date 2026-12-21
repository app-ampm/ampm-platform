import { ClosingBand } from "@/components/site";

import { SERVICES_NEXT_STEP_HEADING_ID } from "./services-ids";
import { ServicesSection } from "./services-section";

/**
 * PUB-03, Services (Web-Services, WebM-Services): the four services as bands, then on paper what to do
 * when none of them is the obvious one.
 */
export function ServicesPage() {
  return (
    <>
      <ServicesSection />
      <ClosingBand
        headingId={SERVICES_NEXT_STEP_HEADING_ID}
        ground="paper"
        title="Not sure which you need?"
        body="Start with hotel discovery. Everything else can follow."
      />
    </>
  );
}
