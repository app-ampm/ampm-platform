import {
  HOTEL_FORM_SECTION_KEYS,
  type HotelFormDraftSections,
  type HotelFormSectionKey,
} from "@ampm/core";

import { momentOf } from "./hotel-form-time";
import { OVERVIEW_COPY } from "./overview-copy";

const COPY = OVERVIEW_COPY.sections;

type SavedSection = HotelFormDraftSections[HotelFormSectionKey];

/**
 * Who saved a section last and when: you (told by the API by person, never by name), a colleague by name,
 * or a colleague who withdrew their consent unnamed; null if never.
 *
 * @example
 * lastSavedLine(draft.sections.rooms); // "Last saved by Ravi Kumar on 26 Nov 2026 at 10:42"
 */
export function lastSavedLine(section: SavedSection): string | null {
  if (section.lastEditedAt === null) return null;
  const moment = momentOf(section.lastEditedAt);
  if (section.isLastSaveYours) return COPY.lastSavedByYou(moment);
  return section.lastEditedBy === null
    ? COPY.lastSavedUnnamed(moment)
    : COPY.lastSaved(section.lastEditedBy, moment);
}

/**
 * The section saved last, whichever it is; null while nothing is saved.
 *
 * @example
 * lastSavedSection(draft.sections)?.lastEditedAt;
 */
export function lastSavedSection(sections: HotelFormDraftSections): SavedSection | null {
  return HOTEL_FORM_SECTION_KEYS.map((key) => sections[key]).reduce<SavedSection | null>(
    (latest, section) =>
      section.lastEditedAt !== null && section.lastEditedAt > (latest?.lastEditedAt ?? "")
        ? section
        : latest,
    null,
  );
}
