import type { ReactNode } from "react";

import { cn, textStyles } from "@ampm/ui/styles";

import { siteColumnStyles, siteGutterStyles } from "@/components/site/site.styles";
import { MAIN_ID, SkipLink } from "@/components/site/skip-link";

import { HOTEL_FORM_COPY as COPY } from "./hotel-form-copy";
import { SignedInAs } from "./signed-in-as";

/**
 * The hotel form's own frame (D-189 §8; Hotel-1-Start), apart from the marketing site's: a midnight bar
 * with the wordmark as plain text (no link away from the form, no navigation, no chat pill) and, once
 * signed in, who is filling it in; the page on pearl paper; one quiet line as the footer. The skip link
 * still leads past the bar.
 *
 *   <HotelFormFrame>{children}</HotelFormFrame>
 */
export function HotelFormFrame({ children }: { readonly children: ReactNode }) {
  return (
    <>
      <SkipLink />
      <div className="on-night flex min-h-screen flex-col bg-surface text-primary">
        <header className={cn("on-night bg-surface py-4 text-primary", siteGutterStyles)}>
          <div
            className={cn(
              siteColumnStyles,
              "min-h-touch flex-row items-center justify-between gap-4",
            )}
          >
            <p className={cn(textStyles({ variant: "wordmark" }), "shrink-0 tracking-wordmark")}>
              {COPY.wordmark}
            </p>
            <SignedInAs />
          </div>
        </header>
        <main
          id={MAIN_ID}
          className="flex w-full flex-1 flex-col px-4 pb-12 pt-6.5 md:px-10 md:pb-16 md:pt-9 lg:px-14"
        >
          <div className="mx-auto flex w-full max-w-6xl flex-col">{children}</div>
        </main>
        <footer className="w-full px-4 pb-8 md:px-10 lg:px-14">
          <p
            className={cn(
              textStyles({ variant: "caption", tone: "muted" }),
              "mx-auto w-full max-w-6xl",
            )}
          >
            {COPY.footer}
          </p>
        </footer>
      </div>
    </>
  );
}
