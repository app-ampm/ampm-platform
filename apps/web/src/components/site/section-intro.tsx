import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@ampm/ui/styles";

import { SectionHeading } from "./section-heading";
import { textLinkStyles } from "./site.styles";

export interface SectionIntroProps {
  readonly title: ReactNode;
  /** The heading's id, for the band's `labelledBy`. */
  readonly headingId: string;
  /** The way on from this part of the page ("How it works"). */
  readonly action: { readonly href: string; readonly label: string };
  /** What the heading opens. The link stands beside the heading at a desk and below this on a phone. */
  readonly children: ReactNode;
}

/**
 * A part of a page that leads to another: its heading, what it shows, and the link to the rest. The
 * link comes last in the page's order, so a keyboard reaches it after the cards it sums up.
 *
 *   <SectionIntro title="Where we plan" headingId="destinations-heading"
 *     action={{ href: "/destinations", label: "All destinations" }}>…cards…</SectionIntro>
 */
export function SectionIntro({ title, headingId, action, children }: SectionIntroProps) {
  return (
    <div className="relative flex flex-col gap-6 md:gap-12">
      <SectionHeading id={headingId} className="md:pr-64">
        {title}
      </SectionHeading>
      {children}
      <Link
        href={action.href}
        className={cn(
          textLinkStyles(),
          // Absolute from a tablet: level with the heading's foot, while the reading order stays.
          "md:absolute md:right-0 md:top-3 xl:top-5",
        )}
      >
        {action.label}
      </Link>
    </div>
  );
}
