import type { DesignCategory, DesignListItem } from "@ampm/core";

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
