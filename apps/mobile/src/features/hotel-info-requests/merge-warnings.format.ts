import type { HotelMergeItem, HotelMergeNote, HotelMergePreview } from "@ampm/core";

import { mergeItemTitle } from "./merge-review.model";

/**
 * One of the review's notes after the name of its line, as the screen shows it; alone when it is about the
 * whole form.
 *
 *   noteText(note, preview.items) // "Sunset Lawn: Choose a venue type for this new venue"
 */
export function noteText(note: HotelMergeNote, items: readonly HotelMergeItem[]): string {
  const item = items.find((entry) => entry.key === note.itemKey);
  return item === undefined ? note.message : `${mergeItemTitle(item)}: ${note.message}`;
}

/**
 * What deserves a second look before saving, one line each and each named after its line, so two that say
 * the same can be told apart.
 *
 *   warningTexts(preview) // ["Durbar Hall: Seated capacity is above floating capacity: check both"]
 */
export function warningTexts(
  preview: Pick<HotelMergePreview, "items" | "warnings">,
): readonly string[] {
  return preview.warnings.map((note) => noteText(note, preview.items));
}
