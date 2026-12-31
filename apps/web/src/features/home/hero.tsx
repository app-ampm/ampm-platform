import Link from "next/link";

import { cn, textStyles } from "@ampm/ui/styles";

import {
  ButtonLink,
  DEMO_HREF,
  PhotoOpening,
  SectionHeading,
  textLinkStyles,
} from "@/components/site";

import { HERO_HEADING_ID } from "./home-ids";

/** The tree and the palace across the water, clear of the words at the left (Main). */
const FRAME = { left: 72, top: 50 } as const;

/**
 * The opening of the home page: the heading at the foot of the lake at dusk, what AMPM does in one line, the demo
 * request and the destinations.
 */
export function Hero() {
  return (
    <PhotoOpening
      photo="hero"
      frame={FRAME}
      headingId={HERO_HEADING_ID}
      layout="stacked"
      heading={
        <SectionHeading as="h1" id={HERO_HEADING_ID} className="max-w-3xl">
          Weddings, planned end to end
        </SectionHeading>
      }
    >
      <p className={cn(textStyles({ tone: "body" }), "text-lg")}>
        Find the right hotel with rates we’ve checked ourselves, then let one team run every
        function.
      </p>
      <div className="flex w-full flex-col items-start gap-4 md:flex-row md:items-center md:gap-6.5">
        <ButtonLink href={DEMO_HREF} size="xl">
          Request a demo
        </ButtonLink>
        <Link href="/destinations" className={textLinkStyles("primary")}>
          Explore destinations
        </Link>
      </div>
    </PhotoOpening>
  );
}
