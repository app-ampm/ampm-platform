import type { ReactNode } from "react";
import { cn, sceneFor, type ArtName } from "@ampm/ui/styles";

import { Artwork } from "@/components/site/artwork";

/** The place's drawing without its moon, which the garland over it would cross. */
const artOf = (city: string | null): ArtName => {
  const scene = sceneFor(city);
  return scene === "lake" ? "lake-nomoon" : scene;
};

export interface PictureSheetProps {
  /** Where the wedding is; null for a link that says nothing of it, which shows the lake. */
  readonly city: string | null | undefined;
  /** Another drawing than the place's: the peacock of the thank you (Rsvp-7-Done). */
  readonly picture?: ArtName | undefined;
  readonly headingId: string;
  /** Over the picture, on the right: the language switch of the invitation. */
  readonly corner?: ReactNode;
  /** centre: an invitation. start: something to read. */
  readonly align?: "center" | "start" | undefined;
  readonly children: ReactNode;
}

/**
 * The place at night under a marigold garland, and a sheet of paper over its foot (Rsvp-1-Welcome, Rsvp-Problem). At a
 * desk the picture stands beside the words, as on every other step.
 *
 *   <PictureSheet city="Udaipur" headingId="rsvp-welcome">…</PictureSheet>
 */
export function PictureSheet(props: PictureSheetProps) {
  const { city, headingId, corner, align = "center", children } = props;
  const { picture = city === undefined ? "lake-nomoon" : artOf(city) } = props;
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <div className="on-night relative h-96 shrink-0 overflow-hidden bg-surface lg:sticky lg:top-0 lg:h-screen lg:w-112">
        <Artwork name={picture} lazy={false} className="size-full lg:object-bottom" />
        <Artwork name="toran" lazy={false} className="absolute inset-x-0 top-0 h-18 w-full" />
        {corner ? <div className="absolute right-4.5 top-20">{corner}</div> : null}
      </div>
      <section
        aria-labelledby={headingId}
        className="relative -mt-9 flex flex-1 flex-col rounded-t-3xl bg-surface px-6 pb-10 pt-8 lg:mt-0 lg:justify-center lg:rounded-none lg:px-14"
      >
        <div
          className={cn(
            "mx-auto flex w-full max-w-lg flex-col gap-3.5",
            align === "center" && "items-center text-center",
          )}
        >
          {children}
        </div>
      </section>
    </div>
  );
}
