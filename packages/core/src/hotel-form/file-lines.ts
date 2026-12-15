import type { HotelFormFileSlot, HotelFormFileView } from "../schemas/hotel-form-files";
import { HOTEL_FORM_FILE_SLOTS, isHotelFormPhotoSlot } from "../schemas/hotel-form-files";
import type { HotelFormSectionKey } from "../schemas/hotel-form-section-keys";
import type { AnswerLine } from "./answer-lines";
import { HOTEL_FORM_FILE_COPY, HOTEL_FORM_FILE_SLOT_NAMES } from "./file-copy";

/*
 * The hotel form's kept files read back beside a section's answers (D-197): HF-06's review and HF-07's
 * status page list them under the section their field is in, never as answers (they are not part of the
 * answers' hash's text, only of the revision's file list).
 */

/**
 * The section each slot's field is in: the fact sheet, floor plans and property photos in Fact sheet and
 * media; the menus and dining photos in Food and beverage; a row's photos in its rows' section.
 */
export const HOTEL_FORM_SLOT_SECTION: Readonly<Record<HotelFormFileSlot, HotelFormSectionKey>> = {
  fact_sheet: "fact_sheet_media",
  floor_plan: "fact_sheet_media",
  photo_property: "fact_sheet_media",
  food_menu: "food_beverage",
  beverage_menu: "food_beverage",
  photo_dining: "food_beverage",
  photo_room: "rooms",
  photo_venue: "venues",
};

/** A slot's line's label: its name, or for a row's photos the rows' together. */
const LINE_LABEL: Readonly<Record<HotelFormFileSlot, string>> = {
  ...HOTEL_FORM_FILE_SLOT_NAMES,
  photo_room: HOTEL_FORM_FILE_COPY.roomPhotos,
  photo_venue: HOTEL_FORM_FILE_COPY.venuePhotos,
};

/**
 * A section's kept files as lines: each slot that has any, in the form's order, its documents by name
 * and its photos counted.
 *
 * @example
 * fileLinesOf("food_beverage", draft.files);
 * // [{ label: "Food menu", value: "menu.pdf; bar.xlsx" }, { label: "Photos of dining", value: "3 photos" }]
 */
export function fileLinesOf(
  sectionKey: HotelFormSectionKey,
  files: readonly HotelFormFileView[],
): AnswerLine[] {
  return HOTEL_FORM_FILE_SLOTS.filter((slot) => HOTEL_FORM_SLOT_SECTION[slot] === sectionKey)
    .map((slot) => {
      const kept = files.filter((file) => file.slot === slot && file.status === "stored");
      const value = isHotelFormPhotoSlot(slot)
        ? HOTEL_FORM_FILE_COPY.photoCount(kept.length)
        : kept.map((file) => file.name).join("; ");
      return { label: LINE_LABEL[slot], value, count: kept.length };
    })
    .filter((line) => line.count > 0)
    .map(({ label, value }) => ({ label, value }));
}
