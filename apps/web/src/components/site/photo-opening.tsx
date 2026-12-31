import type { ReactNode } from "react";

import { cn, type PhotoFrame, type PhotoName } from "@ampm/ui/styles";

import { FULL_BLEED, Photo } from "./photo";
import { PhotoFade } from "./photo-fade";
import { siteColumnStyles, siteGutterStyles } from "./site.styles";

export interface PhotoOpeningProps {
  readonly photo: PhotoName;
  readonly frame?: PhotoFrame | undefined;
  /** The id of the heading that names the page. */
  readonly headingId: string;
  /** The page's h1. */
  readonly heading: ReactNode;
  /** The line and the actions: at the right of the heading at a desk, under it on a phone. */
  readonly children?: ReactNode;
  /** `stacked`: under the heading at a desk too, as on the home page. */
  readonly layout?: "beside" | "stacked" | undefined;
}

/**
 * How a page of the site opens (Dusk): a photograph from edge to edge that runs up behind the top bar, with the heading
 * and its line at its foot, where it fades into the page.
 *
 *   <PhotoOpening photo="lake" headingId="place" heading={<SectionHeading as="h1" id="place">Udaipur</SectionHeading>}>
 *     <p>Lakes, palaces and hills.</p>
 *   </PhotoOpening>
 */
export function PhotoOpening(props: PhotoOpeningProps) {
  const { photo, frame, headingId, heading, children, layout = "beside" } = props;
  return (
    <section
      aria-labelledby={headingId}
      // Pulled up under the top bar, so the photograph runs behind it.
      className="on-night relative -mt-20 flex min-h-160 grow flex-col justify-end overflow-hidden bg-surface pt-32 text-primary lg:-mt-24 lg:pt-40"
    >
      {/* Absolute: the photograph and its fade lie behind the words. */}
      <Photo
        name={photo}
        frame={frame}
        sizes={FULL_BLEED}
        lazy={false}
        className="absolute inset-0"
      />
      <PhotoFade name="phone" className="md:hidden" />
      <PhotoFade name="page" side className="hidden md:block" />
      <div className={cn("relative pb-10 lg:pb-14", siteGutterStyles)}>
        <div
          className={cn(
            siteColumnStyles,
            "items-start gap-5 md:gap-6.5",
            layout === "beside" && "lg:flex-row lg:items-end lg:justify-between lg:gap-14",
          )}
        >
          {heading}
          {children ? (
            <div className="flex w-full max-w-xl flex-col items-start gap-5 lg:max-w-md">
              {children}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
