import type { DesignCategory, DesignListItem } from "@ampm/core";
import type { SceneName } from "@ampm/ui";

import { functionLook } from "@/features/wedding-functions/function-look";

/** A design as far as seeing it goes: what a card or a stage needs of it, whatever else is known. */
export type DesignLook = Pick<DesignListItem, "title" | "category" | "function">;

/* What a design is of and for, as its family and the team both read and see it (CP-28, TW-40). */

const CATEGORY: Readonly<Record<DesignCategory, string>> = {
  render: "Décor drawing",
  moodboard: "Mood board",
  concept: "Idea",
  invitation: "Invitation",
  save_the_date: "Save the date",
  stationery: "Stationery",
  signage: "Signs",
  other: "Something else",
};

/** What a design is of, in a word or two. */
export const categoryName = (category: DesignCategory): string => CATEGORY[category];

/** What a design is of, and for: "Décor drawing, for the Sangeet". */
export const whatItIs = ({
  category,
  function: fn,
}: Pick<DesignListItem, "category" | "function">): string =>
  `${CATEGORY[category]}, for ${fn ? fn.name : "the whole wedding"}`;

/** The printed ones are drawn as cards and envelopes, whatever they are for. */
const ON_PAPER: readonly DesignCategory[] = ["invitation", "save_the_date", "stationery"];

/**
 * The drawing that stands for a design until it has a picture: its function's, or what it is printed as.
 *
 * @example
 * designScene({ category: "render", function: sangeet }); // "sangeet"
 */
export function designScene({
  category,
  function: fn,
}: Pick<DesignListItem, "category" | "function">): SceneName {
  if (ON_PAPER.includes(category)) return "invite";
  return fn ? functionLook({ key: fn.typeKey }).scene : "wedding";
}
