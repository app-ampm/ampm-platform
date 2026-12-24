import type { DesignCategory, DesignListItem } from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { categoryName } from "@/features/designs/design-look";
import {
  PUT_AWAY,
  sharedWords,
  TEAM_ONLY,
  versionChip,
  versionName,
  versionStanding,
  type Chip,
} from "@/features/shown-versions/version.format";
import type { RecordNoun } from "@/features/shown-versions/version-moves";

/* What the team reads about a wedding's designs (TW-40, D-336). No fetching. */

/** What the sheets that ask before a move call it. */
export const DESIGN_NOUN: RecordNoun = { name: "design", parts: "its pictures and its notes" };

const CATEGORIES: readonly DesignCategory[] = [
  "render",
  "moodboard",
  "concept",
  "invitation",
  "save_the_date",
  "stationery",
  "signage",
  "other",
];

/** What a design can be of, in the order they are asked for most. */
export const CATEGORY_OPTIONS: readonly SelectOption<DesignCategory>[] = CATEGORIES.map(
  (value) => ({ value, label: categoryName(value) }),
);

type Placed = Pick<DesignListItem, "status" | "current">;

/** Where a design stands, as its card's chip reads: what its current version says, unless it is put away. */
export function designChip({ status, current }: Placed, now: Date): Chip {
  if (status === "archived") return PUT_AWAY;
  return current ? versionChip(current, now) : TEAM_ONLY;
}

/**
 * The line of words on a design's card: what waits for the family, what they said, or what it shows.
 *
 * @example
 * designLine(design, now); // "Marigold garlands, low seating."
 */
export function designLine(design: DesignListItem, now: Date): string {
  const { current, owner, brief } = design;
  if (!current) return brief ?? `${owner.name} hasn’t started it yet.`;
  const { status, summary, answer } = current;
  if (status === "shared") return sharedWords(current, now);
  if (status === "draft") return summary ?? `${owner.name} is working on it.`;
  if (status === "approved") return summary ?? versionStanding(current, now);
  return answer?.comment ? `“${answer.comment}”` : versionStanding(current, now);
}

/** What the family wrote that nobody has answered: "2 comments to answer"; null while there is none. */
export function unansweredWords({
  unansweredCount,
}: Pick<DesignListItem, "unansweredCount">): string | null {
  if (unansweredCount === 0) return null;
  return unansweredCount === 1 ? "One comment to answer" : `${unansweredCount} comments to answer`;
}

/** A card as a screen reader says it, once. */
export function designSpoken(design: DesignListItem, now: Date): string {
  const standing = [designChip(design, now).label, unansweredWords(design)];
  return [design.title, versionName(design), ...standing, designLine(design, now)]
    .filter(Boolean)
    .join(", ");
}

/** How many, and how many wait for the family: "5 designs, 2 with the family". */
export function designsStanding(designs: readonly Pick<DesignListItem, "status">[]): string {
  const inUse = designs.filter(({ status }) => status !== "archived").length;
  const waiting = designs.filter(({ status }) => status === "review").length;
  const all = `${inUse} ${inUse === 1 ? "design" : "designs"}`;
  return waiting > 0 ? `${all}, ${waiting} with the family` : all;
}
