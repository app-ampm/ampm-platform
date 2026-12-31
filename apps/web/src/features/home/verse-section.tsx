import { cn, textStyles } from "@ampm/ui/styles";

import {
  Band,
  ButtonLink,
  CLIENT_SIGN_IN_URL,
  SectionHeading,
  VERSE_HREF,
  VerseMark,
} from "@/components/site";
import { LaptopAndPhone } from "@/features/ampmverse/devices";

import { HOME_COPY } from "./home-content";
import { VERSE_HEADING_ID } from "./home-ids";

/** The platform: what a client does in it, on a laptop and a phone. */
export function VerseSection() {
  return (
    <Band labelledBy={VERSE_HEADING_ID} className="gap-10 lg:flex-row lg:items-center lg:gap-16">
      <div className="flex flex-col gap-6 lg:w-2/5 xl:w-1/3 xl:shrink-0">
        <VerseMark className="text-5xl" />
        <SectionHeading id={VERSE_HEADING_ID}>{HOME_COPY.verseTitle}</SectionHeading>
        <p className={cn(textStyles({ tone: "body" }), "max-w-md")}>{HOME_COPY.verseText}</p>
        <div className="flex flex-wrap gap-3.5">
          <ButtonLink href={VERSE_HREF} size="lg">
            {HOME_COPY.exploreVerse}
          </ButtonLink>
          <ButtonLink href={CLIENT_SIGN_IN_URL} variant="secondary" size="lg">
            {HOME_COPY.clientLogin}
          </ButtonLink>
        </div>
      </div>
      <LaptopAndPhone className="lg:min-w-0 lg:flex-1" />
    </Band>
  );
}
