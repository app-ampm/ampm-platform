import type { ReactNode } from "react";

import { cn, type PhotoFrame, type PhotoName } from "@ampm/ui/styles";

import { Photo } from "./photo";
import { bandGroundStyles, siteHalfStyles, type BandGround } from "./site.styles";

export interface SplitBandProps {
  readonly photo: PhotoName;
  readonly frame?: PhotoFrame | undefined;
  /** What the photograph shows, only where it says something the words don't. */
  readonly label?: string | undefined;
  /** Which side the photograph fills at a desk; it comes first on a phone. */
  readonly side?: "left" | "right" | undefined;
  readonly ground?: BandGround | undefined;
  /** 640 at a desk, or 520 where a few of them follow each other. */
  readonly height?: "tall" | "low" | undefined;
  /** The id of the heading that names this part of the page. */
  readonly labelledBy: string;
  readonly children: ReactNode;
  /** The words' own classes: a taller band, other gaps. */
  readonly className?: string | undefined;
}

/**
 * One part of a page in two halves that run to the window's edges: a photograph, and the words beside it on ivory or
 * obsidian. Below 1024 the photograph lies across the page and the words stand under it.
 *
 *   <SplitBand photo="book" ground="ivory" labelledBy="property-heading">
 *     <SectionHeading id="property-heading">The right property for the right celebration.</SectionHeading>
 *   </SplitBand>
 */
export function SplitBand(props: SplitBandProps) {
  const { photo, frame, label, side = "left", ground = "night", height = "tall" } = props;
  const { labelledBy } = props;
  return (
    <section
      aria-labelledby={labelledBy}
      className={cn(
        bandGroundStyles({ ground }),
        "flex flex-col lg:flex-row",
        side === "right" && "lg:flex-row-reverse",
      )}
    >
      <Photo
        name={photo}
        frame={frame}
        label={label}
        sizes="(min-width: 1024px) 50vw, 100vw"
        className={cn(
          "h-72 md:h-112 lg:h-auto lg:w-1/2",
          height === "low" ? "lg:min-h-130" : "lg:min-h-160",
        )}
      />
      <div className="flex lg:w-1/2">
        <div
          className={cn(
            siteHalfStyles(side === "left" ? "right" : "left"),
            "flex flex-col justify-center gap-6 px-5 py-14 md:px-10 md:py-16 lg:px-14 xl:gap-6.5 xl:px-18",
            props.className,
          )}
        >
          {props.children}
        </div>
      </div>
    </section>
  );
}
