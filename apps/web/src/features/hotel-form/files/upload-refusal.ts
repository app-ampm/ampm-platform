import {
  HOTEL_FORM_FILE_COPY,
  HOTEL_FORM_FILE_ERRORS,
  capSizeText,
  chosenFileKind,
  contentKindFamilies,
  errors,
  hotelFormSessionRefusalOf,
  hotelFormSlotKinds,
  hotelFormSlotMaxBytes,
  HOTEL_FORM_FILE_SLOT_RULES,
  isAppError,
  spokenList,
  type HotelFormFileSlot,
} from "@ampm/core";

import { refusalOf, type Refusal } from "../refusal";

const COPY = HOTEL_FORM_FILE_COPY;

/**
 * Why a chosen file cannot go to a slot, before anything is sent, or null: a kind the slot does not take,
 * or a file over its kind's cap there (over the slot's largest cap when its kind is unknown). A file
 * whose kind the browser cannot tell (a Word file, a HEIC photo) is sent all the same, so the API's own
 * words say what to do with it.
 *
 * @example
 * earlyRefusalOf("fact_sheet", { name: "menu.xlsx", type: "", size: 1000 }); // "This field takes PDF or PowerPoint."
 */
export function earlyRefusalOf(
  slot: HotelFormFileSlot,
  file: { readonly name: string; readonly type: string; readonly size: number },
): string | null {
  const kind = chosenFileKind({ name: file.name, mimeType: file.type });
  const kinds = hotelFormSlotKinds(slot);
  if (kind !== null && !kinds.includes(kind))
    return COPY.notTaken(spokenList(contentKindFamilies(kinds)));
  const cap =
    kind === null ? hotelFormSlotMaxBytes(slot) : HOTEL_FORM_FILE_SLOT_RULES[slot].caps[kind];
  if (cap !== undefined && file.size > cap) return COPY.tooLarge(capSizeText(cap));
  return null;
}

/**
 * The page's answer to a file route's refusal: the form's (refusalOf), except that a 404 is about the
 * file (replaced, expired), never the link, which the session's own 401 reports.
 *
 * @example
 * uploadRefusalOf(errors.notFound()); // { kind: "message", message: "This file is no longer waiting…" }
 */
export function uploadRefusalOf(error: unknown): Refusal {
  const isFileNotFound =
    isAppError(error) && error.code === "not_found" && hotelFormSessionRefusalOf(error) === null;
  if (!isFileNotFound) return refusalOf(error);
  const isBare = error.message === errors.notFound().message;
  return { kind: "message", message: isBare ? HOTEL_FORM_FILE_ERRORS.notWaiting : error.message };
}
