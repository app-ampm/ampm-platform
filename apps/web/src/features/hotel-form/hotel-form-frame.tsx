import type { ReactNode } from "react";

import { cn, textStyles } from "@ampm/ui/styles";

import { siteColumnStyles, siteGutterStyles } from "@/components/site/site.styles";
import { MAIN_ID, SkipLink } from "@/components/site/skip-link";
import { VerseMark } from "@/components/site/verse-mark";

import { HOTEL_FORM_COPY as COPY } from "./hotel-form-copy";
import { SignedInAs } from "./signed-in-as";

/**
 * The hotel form's own frame (D-189 §8; AHotelForm), apart from the marketing site's: the product's name as
 * plain text (no link away from the form, no navigation, no chat pill), whom the form is for and, once
 * signed in, who is filling it in; the page; one quiet line as the footer. The skip link still leads past
 * the bar.
 *
 *   <HotelFormFrame>{children}</HotelFormFrame>
 */
export function HotelFormFrame({ children }: { readonly children: ReactNode }) {
  return (
    <>
      <SkipLink />
      <div className="on-night flex min-h-screen flex-col bg-surface text-primary">
        <header className={cn("pt-4.5", siteGutterStyles)}>
          <div
            className={cn(
              siteColumnStyles,
              "min-h-touch flex-row flex-wrap items-center gap-x-4 gap-y-2",
            )}
          >
            <p className="mr-auto shrink-0">
              <VerseMark className="text-2xl md:text-3xl" />
            </p>
            <p className={cn(textStyles({ variant: "bodySmall", tone: "body" }), "text-right")}>
              {COPY.audience}
            </p>
            <SignedInAs />
          </div>
        </header>
        <main
          id={MAIN_ID}
          className={cn("flex flex-1 flex-col pb-14 pt-6.5 md:pb-18 md:pt-9", siteGutterStyles)}
        >
          <div className={siteColumnStyles}>{children}</div>
        </main>
        <footer className={cn("pb-8", siteGutterStyles)}>
          <p className={cn(textStyles({ variant: "caption", tone: "muted" }), siteColumnStyles)}>
            {COPY.footer}
          </p>
        </footer>
      </div>
    </>
  );
}
