import { cn, textStyles } from "@ampm/ui/styles";

import {
  ButtonLink,
  ClosingBand,
  ENQUIRY_HREF,
  PhotoOpening,
  SectionHeading,
} from "@/components/site";

import { HOTEL_CONSULTANCY_COPY as COPY } from "./hotel-consultancy-content";
import { CONSULTANCY_CTA_HEADING_ID, CONSULTANCY_HEADING_ID } from "./hotel-consultancy-ids";
import { PlanSection } from "./plan-section";
import { QuestionsSection } from "./questions-section";
import { ShortlistSection } from "./shortlist-section";
import { StepsSection } from "./steps-section";

const REVIEW = { label: COPY.action, href: ENQUIRY_HREF } as const;

/** The hotel consultancy (AsHotelConsultancy): what it answers, how, what a family receives, and the way there. */
export function HotelConsultancyPage() {
  return (
    <>
      <PhotoOpening
        photo="arches"
        frame={{ left: 50, top: 60 }}
        headingId={CONSULTANCY_HEADING_ID}
        heading={
          <SectionHeading as="h1" id={CONSULTANCY_HEADING_ID} className="max-w-4xl">
            {COPY.title}
          </SectionHeading>
        }
      >
        <p className={cn(textStyles({ tone: "body" }), "text-lg lg:text-lg")}>{COPY.lead}</p>
        <ButtonLink href={REVIEW.href} size="lg">
          {REVIEW.label}
        </ButtonLink>
      </PhotoOpening>
      <QuestionsSection />
      <PlanSection />
      <ShortlistSection />
      <StepsSection />
      <ClosingBand
        headingId={CONSULTANCY_CTA_HEADING_ID}
        title={COPY.closingTitle}
        body={COPY.closingText}
        action={REVIEW}
        photo="lake2"
        frame={{ left: 60, top: 50 }}
      />
    </>
  );
}
