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
  /** The id of the heading that names this part of the page. */
  readonly labelledBy?: string | undefined;
  /** Classes for the column: its gaps, its direction at a desk, other padding above and below. */
  readonly className?: string | undefined;
}

/**
 * One part of a page: a ground from edge to edge with the page's column inside it, 52 above and below
 * on a phone and 96 at a desk.
 *
 *   <Band ground="paper" labelledBy="stages-heading" className="gap-8 md:gap-12">
 *     <SectionHeading id="stages-heading">Three stages. Start with the first.</SectionHeading>
 *     …
 *   </Band>
 */
export function Band({ children, ground = "night", labelledBy, className }: BandProps) {
  return (
    <section
      aria-labelledby={labelledBy}
      className={cn(bandGroundStyles({ ground }), siteGutterStyles)}
    >
      <div className={cn(siteColumnStyles, "py-13 md:py-20 xl:py-24", className)}>{children}</div>
    </section>
  );
}
