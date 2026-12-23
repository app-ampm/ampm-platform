import type { ClientDesignItem, ClientDesignVersion } from "@ampm/core";

import { whatItIs } from "@/features/designs/design-look";
import {
  cardChip,
  cardLine,
  given,
  standingsHeadline,
  versionLabel,
} from "@/features/shown-versions/shown-version.format";

/* What a family reads about what AMPM designs for them (CP-28, CP-29, D-337). No fetching. */

/** What a design that is not there means, or one of another wedding: the server never says which. */
export const DESIGN_NOT_HERE = {
  title: "This design isn’t here",
  description: "We may have taken it back, or the link is an old one.",
} as const;

export const DESIGNS_LINE = "Nothing is made until you say yes to it.";

/** What heads the page: "One to decide and two settled". */
export const designsHeadline = (designs: readonly Pick<ClientDesignItem, "standing">[]): string =>
  standingsHeadline(designs, "Your designs");

/** A card as a screen reader says it, once. */
export function designSpoken(design: ClientDesignItem, readerId: string, now: Date): string {
  const { title, current } = design;
  const words = [title, versionLabel(current, false), whatItIs(design)];
  return [...words, cardChip(design, now).label, cardLine(design, readerId, now)].join(", ");
}

/** Who at AMPM sent it and what it is for: "From Ishaan. Décor drawing, for the Sangeet." */
export const fromLine = (
  design: Pick<ClientDesignItem, "category" | "function">,
  { shared }: Pick<ClientDesignVersion, "shared">,
): string => `From ${given(shared.by.name)}. ${whatItIs(design)}.`;
