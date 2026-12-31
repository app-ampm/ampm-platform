import { Band, ClosingBand } from "@/components/site";

import { ComparisonTable } from "./comparison-table";
import { FaqSection } from "./faq-section";
import { DEMO_COPY } from "./how-it-works-content";
import { DEMO_HEADING_ID } from "./how-it-works-ids";
import { PlansSection, type PlansSectionProps } from "./plans-section";
import { StagesSection } from "./stages-section";

/**
 * PUB-02 + PUB-07, How it works and plans (Web-How, WebM-How): the three stages as bands in their own
 * colours, then on paper the comparison, the plans on sale (D-219) and the questions, and the demo as
 * the closing band.
 */
export function HowItWorksPage({ plans }: PlansSectionProps) {
  return (
    <>
      <StagesSection plans={plans} />
      <Band ground="paper" className="gap-13 md:gap-20 xl:gap-24">
        <ComparisonTable />
        <PlansSection plans={plans} />
        <FaqSection />
      </Band>
      <ClosingBand
        photo="hero"
        frame={{ left: 40, top: 50 }}
        headingId={DEMO_HEADING_ID}
        title={DEMO_COPY.title}
        body={DEMO_COPY.body}
      />
    </>
  );
}
