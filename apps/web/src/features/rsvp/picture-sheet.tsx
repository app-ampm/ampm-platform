import type { ReactNode } from "react";

import { cn, type PhotoName } from "@ampm/ui/styles";

import { Photo } from "@/components/site/photo";
import { PhotoFade } from "@/components/site/photo-fade";
import { placePhoto } from "@/components/site/photo-files";

export interface PictureSheetProps {
  /** Where the wedding is; undefined for a link that says nothing of it, which shows no place. */
  readonly city: string | null | undefined;
  /** Another photograph than the place's: the evening's lamps of the thank you (ARsvp3). */
  readonly picture?: PhotoName | undefined;
  readonly headingId: string;
  /** Over the picture, on the right: the language switch of the invitation. */
  readonly corner?: ReactNode;
  /** centre: an invitation. start: something to read. */
  readonly align?: "center" | "start" | undefined;
  readonly children: ReactNode;
}

/**
 * The place at dusk, fading into the page the words stand on (ARsvp1, ARsvpGone). At a desk the photograph stands beside
 * the words, as on every other step.
 *
 *   <PictureSheet city="Udaipur" headingId="rsvp-welcome">…</PictureSheet>
 */
export function PictureSheet(props: PictureSheetProps) {
  const { city, headingId, corner, align = "center", children } = props;
  const { picture = city === undefined ? "tree" : placePhoto(city) } = props;
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <div className="on-night relative h-96 shrink-0 overflow-hidden bg-surface lg:sticky lg:top-0 lg:h-screen lg:w-112">
        <Photo
          name={picture}
          sizes="(min-width: 1024px) 28rem, 100vw"
          lazy={false}
          className="size-full"
        />
        <PhotoFade name="home" className="lg:hidden" />
        {corner ? <div className="absolute right-4.5 top-5">{corner}</div> : null}
      </div>
      <section
        aria-labelledby={headingId}
        className="relative -mt-9 flex flex-1 flex-col px-6 pb-10 lg:mt-0 lg:justify-center lg:px-14 lg:pt-10"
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
