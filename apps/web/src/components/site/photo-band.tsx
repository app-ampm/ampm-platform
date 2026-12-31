import type { ReactNode } from "react";

import { cn, type PhotoFrame, type PhotoName } from "@ampm/ui/styles";

import { FULL_BLEED, Photo } from "./photo";
import { PhotoFade } from "./photo-fade";
import { siteColumnStyles, siteGutterStyles } from "./site.styles";

export interface PhotoBandProps {
  readonly photo: PhotoName;
  readonly frame?: PhotoFrame | undefined;
  /** The id of the heading that names this part of the page. */
  readonly labelledBy: string;
  readonly children: ReactNode;
  /** An anchor other pages link to. */
  readonly id?: string | undefined;
  /** The section's height, where the page wants a taller picture: `lg:min-h-160`. */
  readonly className?: string | undefined;
}

/**
 * A part of a page on a photograph from edge to edge, its words at the foot, where the picture is dark: a heading at the
 * left and the line and the way on at the right at a desk, one under the other below that.
 *
 *   <PhotoBand photo="tree" labelledBy="ground-heading">
 *     <SectionHeading id="ground-heading">Destination Wedding Management</SectionHeading>
 *     <div className="max-w-sm">…</div>
 *   </PhotoBand>
 */
export function PhotoBand({ photo, frame, labelledBy, children, id, className }: PhotoBandProps) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn(
        "on-night relative flex min-h-130 flex-col justify-end overflow-hidden bg-surface pb-12 pt-40 text-primary md:pb-14.5",
        siteGutterStyles,
        className,
      )}
    >
      {/* Absolute: the photograph and its fade lie behind the words. */}
      <Photo name={photo} frame={frame} sizes={FULL_BLEED} className="absolute inset-0" />
      <PhotoFade name="phone" className="md:hidden" />
      <PhotoFade name="band" className="hidden md:block" />
      <div
        className={cn(
          siteColumnStyles,
          "relative gap-6 xl:flex-row xl:items-end xl:justify-between xl:gap-16",
        )}
      >
        {children}
      </div>
    </section>
  );
}
