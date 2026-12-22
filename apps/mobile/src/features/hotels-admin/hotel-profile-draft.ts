import { changedEntries } from "./hotel-form-fields";
import type { HotelProfileDraft } from "./hotel-profile.form";

/**
 * Whether the form holds anything the hotel does not (or an empty form, for a new one): what leaving it
 * would lose, an entry no save would take included.
 *
 * @example
 * isDraftChanged(draft, draftFromHotel(hotel));
 */
export function isDraftChanged(draft: HotelProfileDraft, opened: HotelProfileDraft): boolean {
  return Object.keys(changedEntries(draft, opened)).length > 0;
}

/**
 * The form on a newer copy of its hotel, which arrives while someone is typing (another person's save, an
 * import): what was typed stays, and everything else takes the newer value, so a save sends only what
 * was typed.
 *
 * @example
 * rebaseDraft(draft, draftFromHotel(before), draftFromHotel(now));
 */
export function rebaseDraft(
  draft: HotelProfileDraft,
  opened: HotelProfileDraft,
  newer: HotelProfileDraft,
): HotelProfileDraft {
  return { ...newer, ...changedEntries(draft, opened) };
}
