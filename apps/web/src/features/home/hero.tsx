import { cn, textStyles } from "@ampm/ui/styles";

import {
  ABOUT_HREF,
  ButtonLink,
  HOTEL_CONSULTANCY_HREF,
  PhotoOpening,
  SectionHeading,
} from "@/components/site";

import { HOME_COPY } from "./home-content";
import { HERO_HEADING_ID } from "./home-ids";

/** The tree and the palace across the water, clear of the words at the left (Main). */
const FRAME = { left: 72, top: 50 } as const;

/** The opening of the home page: who AMPM is, at the foot of the lake at dusk, and the two ways to read on. */
export function Hero() {
  return (
    <PhotoOpening
      photo="hero"
      frame={FRAME}
      headingId={HERO_HEADING_ID}
      layout="stacked"
      isTall
      heading={
        <div className="flex flex-col gap-4 md:gap-6">
          {/* Ivory, not the board's gold: small words on a photograph need the contrast. */}
          <p className={textStyles({ variant: "caption", weight: "semibold" })}>
            {HOME_COPY.company}
          </p>
          <SectionHeading as="h1" id={HERO_HEADING_ID} className="max-w-4xl">
            {HOME_COPY.title}
          </SectionHeading>
        </div>
      }
    >
      <p className={cn(textStyles({ tone: "body" }), "max-w-lg text-lg lg:text-lg")}>
        {HOME_COPY.lead}
      </p>
      <div className="flex w-full flex-col items-start gap-3.5 md:flex-row md:flex-wrap">
        <ButtonLink href={ABOUT_HREF} size="lg">
          {HOME_COPY.discover}
        </ButtonLink>
        <ButtonLink href={HOTEL_CONSULTANCY_HREF} variant="secondary" size="lg">
          {HOME_COPY.exploreConsultancy}
        </ButtonLink>
      </div>
    </PhotoOpening>
  );
}
