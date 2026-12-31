import { cn, textStyles } from "@ampm/ui/styles";

import {
  Band,
  ClosingBand,
  PhotoOpening,
  RuledColumns,
  RuledRows,
  SectionHeading,
  SplitBand,
} from "@/components/site";

import { ABOUT_COPY as COPY, DISCIPLINES, PROMISES } from "./about-content";
import {
  ABOUT_CTA_HEADING_ID,
  ABOUT_HEADING_ID,
  BELIEF_HEADING_ID,
  DISCIPLINES_HEADING_ID,
  PROMISES_HEADING_ID,
} from "./about-ids";

/** Why AMPM begins with the hotel: the page's idea at the left, what it means at the right. */
function Belief() {
  return (
    <Band
      labelledBy={BELIEF_HEADING_ID}
      className="gap-7 xl:flex-row xl:items-end xl:gap-18 xl:py-30"
    >
      <SectionHeading id={BELIEF_HEADING_ID} className="xl:w-2/3 xl:text-6.5xl">
        {COPY.beliefTitle}
      </SectionHeading>
      <div className="flex max-w-2xl flex-col gap-4.5 xl:w-1/3">
        {COPY.belief.map((paragraph) => (
          <p key={paragraph} className={cn(textStyles({ tone: "body" }), "text-lg lg:text-lg")}>
            {paragraph}
          </p>
        ))}
      </div>
    </Band>
  );
}

/** PUB-05, the about page (AsAbout): what AMPM is, how it thinks, what it does in which order, and what it promises. */
export function AboutPage() {
  return (
    <>
      <PhotoOpening
        photo="pavilion"
        frame={{ left: 50, top: 58 }}
        headingId={ABOUT_HEADING_ID}
        heading={
          <SectionHeading as="h1" id={ABOUT_HEADING_ID} className="max-w-4xl">
            {COPY.title}
          </SectionHeading>
        }
      >
        <p className={cn(textStyles({ tone: "body" }), "text-lg lg:text-lg")}>{COPY.lead}</p>
      </PhotoOpening>
      <Belief />
      <SplitBand
        photo="lounge"
        frame={{ left: 26, top: 50 }}
        ground="paper"
        labelledBy={DISCIPLINES_HEADING_ID}
        className="md:gap-9 xl:gap-11"
      >
        <SectionHeading id={DISCIPLINES_HEADING_ID}>{COPY.disciplinesTitle}</SectionHeading>
        <RuledRows rows={DISCIPLINES} look="close" />
      </SplitBand>
      <Band ground="gold" labelledBy={PROMISES_HEADING_ID} className="gap-8 md:gap-11 xl:py-21">
        <SectionHeading id={PROMISES_HEADING_ID}>{COPY.promisesTitle}</SectionHeading>
        <RuledColumns columns={PROMISES} />
      </Band>
      <ClosingBand headingId={ABOUT_CTA_HEADING_ID} photo="lake" frame={{ left: 80, top: 50 }} />
    </>
  );
}
