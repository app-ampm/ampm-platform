import type { ReactNode } from "react";
import { cn, textStyles, type PhotoName } from "@ampm/ui/styles";

import { StepHeading } from "@/components/form/step-heading";
import { Photo } from "@/components/site/photo";

import { PlaceFade } from "./place-fade";

/** The box is a strip on a phone and half the window at a desk, where the picture is as wide as its height asks. */
const SIZES = "(min-width: 1024px) 170vh, (min-width: 768px) 100vw, 130vw";

export interface PictureSheetProps {
  readonly picture: PhotoName;
  readonly headingId: string;
  readonly title: string;
  /** What it means, on a line under the heading. */
  readonly lead: string;
  /** Said at once by a screen reader: something went wrong. */
  readonly isAlert?: boolean | undefined;
  /** A form follows, so a phone shows less of the picture (AmRsvpNewLink). */
  readonly isShort?: boolean | undefined;
  readonly children?: ReactNode;
}

/**
 * A page that stands alone, beside the steps of a reply: a photograph over it on a phone and beside it at a desk, what
 * happened, and the way on (ARsvpHeld, ARsvpGone, ARsvpSent).
 *
 *   <PictureSheet picture="tree" headingId="rsvp-no-link" title={noLink.title} lead={noLink.body} />
 */
export function PictureSheet(props: PictureSheetProps) {
  const { picture, headingId, title, lead, isAlert = false, isShort = false, children } = props;
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <div
        className={cn(
          "relative shrink-0 overflow-hidden lg:sticky lg:top-0 lg:h-screen lg:w-1/2",
          isShort ? "h-56 md:h-72" : "h-72 md:h-96",
        )}
      >
        <Photo name={picture} sizes={SIZES} lazy={false} className="size-full" />
        <PlaceFade name="strip" className="lg:hidden" />
        <PlaceFade name="edge" className="hidden lg:block" />
      </div>
      <section
        aria-labelledby={headingId}
        className="mx-auto flex w-full min-w-0 max-w-3xl flex-1 flex-col px-5 pb-8 pt-1 md:px-10 lg:mx-0 lg:max-w-none lg:justify-center lg:py-14 xl:px-18"
      >
        <div className="flex flex-col gap-3">
          <StepHeading id={headingId} title={title} className="max-w-xl lg:text-6xl" />
          <p
            role={isAlert ? "alert" : undefined}
            className={cn(textStyles({ tone: "body" }), "max-w-lg text-md lg:text-lg")}
          >
            {lead}
          </p>
        </div>
        {children ? (
          <div className="flex max-w-xl flex-col items-start gap-5.5 pt-6 lg:pt-8">{children}</div>
        ) : null}
      </section>
    </div>
  );
}
