import type { ClientDesignItem, ClientDesignVersion } from "@ampm/core";

import { whatItIs } from "@/features/designs/design-look";
import {
  cardChip,
  cardLine,
  given,
  standingsLine,
  versionLabel,
} from "@/features/shown-versions/shown-version.format";

/* What a family reads about what AMPM designs for them (CP-28, CP-29, D-337). No fetching. */

/** What a design that is not there means, or one of another wedding: the server never says which. */
export const DESIGN_NOT_HERE = {
  title: "This design isn’t here",
  description: "We may have taken it back, or the link is an old one.",
} as const;

const DESIGNS_LINE = "Nothing is made until you say yes to it.";

/** Under the title: "One to decide and two settled. Nothing is made until you say yes to it." */
export const designsLine = (
  designs: readonly Pick<ClientDesignItem, "standing">[],
  isOver = false,
): string => standingsLine(designs, DESIGNS_LINE, isOver);

/** Every design, and those of the wedding rather than of one function, among the functions to look through. */
export const EVERY_FUNCTION = "every";
const NO_FUNCTION = "none";

/** What the designs are looked through by, once there are more than a row of them for more than one function. */
const WORTH_SORTING = 4;

type ForFunction = Pick<ClientDesignItem, "function">;

const groupOf = (design: ForFunction): string => design.function?.id ?? NO_FUNCTION;

/**
 * The functions there are designs for, to look through them by (ADesigns' chips); none while there are few of them, or
 * all are for the same.
 *
 * @example
 * designGroups(designs); // [{ value: "every", label: "Everything" }, { value: "…", label: "Mehendi" }, …]
 */
export function designGroups(
  designs: readonly ForFunction[],
): readonly { readonly value: string; readonly label: string }[] {
  const names = new Map(
    designs.map((design) => [groupOf(design), design.function?.name ?? "The whole wedding"]),
  );
  if (designs.length < WORTH_SORTING || names.size < 2) return [];
  const groups = [...names].map(([value, label]) => ({ value, label }));
  return [{ value: EVERY_FUNCTION, label: "Everything" }, ...groups];
}

/** Those of one of its groups. */
export const designsOf = <D extends ForFunction>(designs: readonly D[], group: string): D[] =>
  designs.filter((design) => group === EVERY_FUNCTION || groupOf(design) === group);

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
