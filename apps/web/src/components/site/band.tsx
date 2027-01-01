import type { ReactNode } from "react";

import { cn } from "@ampm/ui/styles";

import {
  bandGroundStyles,
  siteColumnStyles,
  siteGutterStyles,
  type BandGround,
} from "./site.styles";

export interface BandProps {
  readonly children: ReactNode;
  readonly ground?: BandGround | undefined;
  /** An anchor other pages link to. */
  readonly id?: string | undefined;
  /** The id of the heading that names this part of the page. */
  readonly labelledBy?: string | undefined;
  /** Classes for the column: its gaps, its direction at a desk, other padding above and below. */
  readonly className?: string | undefined;
}

/**
 * One part of a page: a ground from edge to edge with the page's column inside it, 56 above and below
 * on a phone and 104 at a desk.
 *
 *   <Band ground="ivory" labelledBy="stages-heading" className="gap-8 md:gap-12">
 *     <SectionHeading id="stages-heading">Four disciplines, in this order.</SectionHeading>
 *     …
 *   </Band>
 */
export function Band({ children, ground = "night", id, labelledBy, className }: BandProps) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn(bandGroundStyles({ ground }), siteGutterStyles)}
    >
      <div className={cn(siteColumnStyles, "py-14 md:py-20 xl:py-26", className)}>{children}</div>
    </section>
  );
}
