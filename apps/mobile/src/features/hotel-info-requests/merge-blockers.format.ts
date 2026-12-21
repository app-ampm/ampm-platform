import type { HotelMergePreview } from "@ampm/core";

import { noteText } from "./merge-warnings.format";

/** Lines still without a choice, counted once instead of repeating the planner's note for each. */
function undecidedText(count: number): string {
  return count === 1 ? "One line still needs a choice." : `${count} lines still need a choice.`;
}

/** The planner's notes in this page's words; one it does not list keeps the planner's, after its line's name. */
const WORDS: Readonly<Record<string, string>> = {
  unconfirmed: "Say how you checked a contact’s new details.",
  two_primaries: "Only one contact can be the one to ask first.",
  needs_override:
    "The hotel has not said yes to showing its details, and clients can see it. Give a reason below.",
};

/**
 * What still stops a form being added to our hotels, one line each: the choices left, then the rest, each
 * the page has no words for named after its line.
 *
 *   blockerTexts(preview) // ["3 lines still need a choice."]
 */
export function blockerTexts({
  blockers,
  items,
}: Pick<HotelMergePreview, "blockers" | "items">): readonly string[] {
  const undecided = blockers.filter((note) => note.code === "undecided").length;
  const others = blockers
    .filter((note) => note.code !== "undecided")
    .map((note) => WORDS[note.code] ?? noteText(note, items));
  return [...(undecided > 0 ? [undecidedText(undecided)] : []), ...new Set(others)];
}
