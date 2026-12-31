import type { ReactNode, Ref } from "react";

import { cn, textStyles } from "@ampm/ui/styles";

/**
 * How big a heading stands: `page` opens a page or closes one (50 on a phone, 76 on a tablet, 96 at a
 * desk), `band` opens a part of it (42, 50, 60).
 */
const SIZES = {
  page: "text-5.5xl md:text-6.5xl xl:text-7xl",
  band: "text-5xl md:text-5.5xl xl:text-6xl",
} as const;

export interface SectionHeadingProps {
  readonly children: ReactNode;
  /** h2 for a part of the page (default); h1 for the page's own heading. */
  readonly as?: "h1" | "h2" | undefined;
  /** `page` for an h1, `band` for an h2, unless a caller says otherwise. */
  readonly size?: keyof typeof SIZES | undefined;
  readonly id?: string | undefined;
  /** For a heading that takes focus when its page replaces another in place: it becomes focusable. */
  readonly headingRef?: Ref<HTMLHeadingElement> | undefined;
  readonly className?: string | undefined;
}

/**
 * A Cormorant Garamond heading, balanced across its lines.
 *
 *   <SectionHeading as="h1" id="services-heading">What we take off your hands</SectionHeading>
 */
export function SectionHeading({
  children,
  as: Heading = "h2",
  size = Heading === "h1" ? "page" : "band",
  id,
  headingRef,
  className,
}: SectionHeadingProps) {
  return (
    <Heading
      ref={headingRef}
      id={id}
      tabIndex={headingRef ? -1 : undefined}
      className={cn(
        textStyles({ variant: "title" }),
        "text-balance",
        SIZES[size],
        headingRef && "outline-none",
        className,
      )}
    >
      {children}
    </Heading>
  );
}
