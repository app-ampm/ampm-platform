import { cn, textStyles } from "@ampm/ui/styles";

import {
  ButtonLink,
  CLIENT_SIGN_IN_URL,
  ENQUIRY_HREF,
  FULL_BLEED,
  Photo,
  VerseMark,
  siteColumnStyles,
  siteGutterStyles,
} from "@/components/site";

import { VERSE_COPY as COPY } from "./ampmverse-content";
import { LaptopAndPhone } from "./devices";

export const VERSE_PAGE_HEADING_ID = "ampmverse-heading";

/** How the platform's page opens (AsVerse): its name in the middle, the two ways in, and the app on a laptop and a phone. */
export function VerseOpening() {
  return (
    <section
      aria-labelledby={VERSE_PAGE_HEADING_ID}
      className="on-night relative -mt-20 overflow-hidden bg-surface pt-30 text-primary lg:-mt-24 lg:pt-36"
    >
      {/* Absolute: the photograph lies behind the words, and ends in the page's own dark behind the laptop. */}
      <Photo
        name="tree"
        frame={{ left: 50, top: 40 }}
        fade="veil"
        sizes={FULL_BLEED}
        lazy={false}
        className="absolute inset-x-0 top-0 h-hero"
      />
      <div className={cn("relative pb-14 md:pb-20 xl:pb-26", siteGutterStyles)}>
        <div className={cn(siteColumnStyles, "items-center gap-5.5 text-center")}>
          <h1 id={VERSE_PAGE_HEADING_ID}>
            <VerseMark className="text-6xl md:text-7xl xl:text-8xl" />
          </h1>
          <p
            className={cn(
              textStyles({ tone: "body", align: "center" }),
              "max-w-2xl text-lg lg:text-lg",
            )}
          >
            {COPY.lead}
          </p>
          <div className="mb-6 flex flex-col items-center gap-3.5 md:mb-10 md:flex-row">
            <ButtonLink href={CLIENT_SIGN_IN_URL} size="lg" className="self-center">
              {COPY.clientLogin}
            </ButtonLink>
            <ButtonLink href={ENQUIRY_HREF} variant="secondary" size="lg" className="self-center">
              {COPY.invitation}
            </ButtonLink>
          </div>
          <LaptopAndPhone lazy={false} className="max-w-5xl" />
        </div>
      </div>
    </section>
  );
}
