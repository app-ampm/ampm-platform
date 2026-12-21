import type { ReactNode } from "react";

import { cn, textStyles } from "@ampm/ui/styles";

import {
  SectionHeading,
  bandGroundStyles,
  siteColumnStyles,
  siteGutterStyles,
} from "@/components/site";

import { ExampleDesign, ExampleHotel } from "./example-cards";
import { APPROVAL_HEADING_ID, DATED_HEADING_ID } from "./home-ids";

interface PromiseProps {
  readonly headingId: string;
  readonly title: string;
  readonly body: string;
  readonly example: ReactNode;
  /** The example goes to the left of the words at a desk; below them on a phone, whatever the side. */
  readonly isExampleFirst?: boolean | undefined;
}

/** One promise and what it looks like inside AMPM. */
function PromiseRow({ headingId, title, body, example, isExampleFirst = false }: PromiseProps) {
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "flex flex-col gap-6 md:items-center md:gap-14 lg:gap-20",
        isExampleFirst ? "md:flex-row-reverse" : "md:flex-row",
      )}
    >
      <div className="flex flex-col gap-4 md:flex-1 md:gap-5">
        <SectionHeading id={headingId}>{title}</SectionHeading>
        <p className={cn(textStyles({ tone: "body" }), "text-lg md:max-w-xl md:text-xl")}>{body}</p>
      </div>
      <div className="flex w-full justify-center md:flex-1">{example}</div>
    </section>
  );
}

/** What AMPM holds itself to: a date on every rate, and nothing built without the family's yes. */
export function PromisesSection() {
  return (
    <div className={cn(bandGroundStyles(), siteGutterStyles)}>
      <div className={cn(siteColumnStyles, "gap-13 py-13 md:gap-20 md:py-20 xl:py-28")}>
        <PromiseRow
          headingId={DATED_HEADING_ID}
          title="Dated, not guessed"
          body="Every hotel rate carries the date AMPM last checked it. When a rate is old, we say so. You see whether a venue holds your guests before you fall for it."
          example={<ExampleHotel />}
          isExampleFirst
        />
        <PromiseRow
          headingId={APPROVAL_HEADING_ID}
          title="Nothing without your yes"
          body="Designs, menus and invitations come to you as versions. Pin a comment to the exact spot you want changed, then approve the version you love. It doesn’t change after that."
          example={<ExampleDesign />}
        />
      </div>
    </div>
  );
}
