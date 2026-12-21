import {
  HOTEL_FORM_SECTION_KEYS,
  type HotelFormDraftSections,
  type HotelFormSectionKey,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui/styles";
import type { SiteIconName } from "@ampm/web-forms";

/*
 * A section's status as the overview and the review show it (D-190 §5): not started until its first save,
 * then started or done (core's completeness, stored on every save), or No changes on a refresh.
 * The fact sheet section is complete once it has its month and a kept fact sheet (D-197; the API decides
 * on each save and upload), and shows Not started until something in it is saved.
 */

export type SectionStatus = "not_started" | "in_progress" | "complete" | "no_changes";

/**
 * The pill each section status wears (Hotel-2-Overview): done in deep peacock with a tick, started in
 * gold with a pencil, not started quiet. The word carries the meaning.
 */
export const SECTION_TONE: Readonly<Record<SectionStatus, StatusTone>> = {
  not_started: "neutral",
  in_progress: "danger",
  complete: "success",
  no_changes: "success",
};

/** The icon beside each status's word; not started has only its words. */
export const SECTION_ICON: Readonly<Partial<Record<SectionStatus, SiteIconName>>> = {
  in_progress: "pencil",
  complete: "check",
  no_changes: "check",
};

interface SectionState {
  readonly version: number;
  readonly isComplete: boolean;
  readonly noChanges: boolean;
}

/**
 * The status a section shows.
 *
 * @example
 * sectionStatusOf(draft.sections.rooms); // "in_progress"
 */
export function sectionStatusOf(section: SectionState): SectionStatus {
  if (section.noChanges) return "no_changes";
  if (section.version === 0) return "not_started";
  return section.isComplete ? "complete" : "in_progress";
}

/** Whether a section is done: complete, or marked No changes. */
const isDone = (section: SectionState): boolean => {
  const status = sectionStatusOf(section);
  return status === "complete" || status === "no_changes";
};

/**
 * How many sections are done: complete, or marked No changes.
 *
 * @example
 * doneSectionsOf(draft.sections); // 3
 */
export function doneSectionsOf(sections: HotelFormDraftSections): number {
  return HOTEL_FORM_SECTION_KEYS.filter((key) => isDone(sections[key])).length;
}

/**
 * The first section still to do, in the form's order; null once all seven are done.
 *
 * @example
 * nextSectionToDo(draft.sections); // "venues"
 */
export function nextSectionToDo(sections: HotelFormDraftSections): HotelFormSectionKey | null {
  return HOTEL_FORM_SECTION_KEYS.find((key) => !isDone(sections[key])) ?? null;
}
