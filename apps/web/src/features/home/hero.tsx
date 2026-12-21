import Link from "next/link";

import { cn, textStyles } from "@ampm/ui/styles";

import {
  Artwork,
  ButtonLink,
  DEMO_HREF,
  SectionHeading,
  siteColumnStyles,
  siteGutterStyles,
  textLinkStyles,
} from "@/components/site";

import { HERO_HEADING_ID } from "./home-ids";

const PALACE = "A lake palace at night, lamps lit in its windows";

/** The stars behind the top bar and the heading. */
function Sky() {
  return (
    <Artwork
      name="sky-wide"
      lazy={false}
      // Absolute: the sky lies behind the whole opening, from the top of the page.
      className="absolute inset-x-0 top-0 hidden h-auto w-full md:block"
    />
  );
}

/**
 * The palace on its lake, edge to edge, with the moon over it. From a desk it stands behind the lower
 * half of the words, so the drawing's empty sky is where they are read.
 */
function Palace() {
  return (
    <div className="relative mt-3 md:-mt-14 lg:-mt-64 xl:-mt-80">
      {/* Absolute: the moon hangs in the drawing's sky, half off the edge on a phone. */}
      <span
        aria-hidden
        className="absolute -right-11 -top-16 size-36 rounded-full bg-primary md:-top-40 md:right-10 lg:-top-20 lg:size-40 xl:-top-36 xl:right-20 xl:size-52"
      />
      <Artwork
        name="home-front"
        label={PALACE}
        lazy={false}
        className="relative h-80 w-full object-bottom md:hidden"
      />
      <Artwork
        name="wide-front"
        label={PALACE}
        lazy={false}
        className="relative hidden h-auto w-full md:block"
      />
    </div>
  );
}

/**
 * The opening of the home page: the heading across the night sky, what AMPM does in one line, the demo
 * request and the destinations, over the palace on its lake.
 */
export function Hero() {
  return (
    <section
      aria-labelledby={HERO_HEADING_ID}
      // Pulled up under the top bar, so the stars run behind it.
      className="relative -mt-20 overflow-hidden pt-20 lg:-mt-24 lg:pt-24"
    >
      <Sky />
      <div className={cn("relative z-raised pt-4 md:pt-10 xl:pt-13", siteGutterStyles)}>
        <div className={cn(siteColumnStyles, "items-start gap-4 md:gap-6.5")}>
          <SectionHeading as="h1" id={HERO_HEADING_ID} className="max-w-5xl text-5.5xl">
            Weddings, planned end to end
          </SectionHeading>
          <p className={cn(textStyles({ weight: "semibold" }), "max-w-xs text-lg md:text-xl")}>
            Find the right hotel with rates we’ve checked ourselves, then let one team run every
            function.
          </p>
          <ButtonLink href={DEMO_HREF} size="xl">
            Request a demo
          </ButtonLink>
          <Link href="/destinations" className={cn(textLinkStyles("primary"), "hidden md:flex")}>
            Explore destinations
          </Link>
        </div>
      </div>
      <Palace />
    </section>
  );
}
