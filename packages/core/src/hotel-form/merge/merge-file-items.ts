import { canonicalJson } from "../../canonical-json";
import type { HotelMergeItem } from "../../schemas/hotel-form-merge";
import { HOTEL_FORM_SLOT_SECTION } from "../file-lines";
import { fileSides } from "./merge-file-sides";
import type { MergeFile, MergeInput } from "./merge-types";

/*
 * The review's file items (plan §4.6 Files): each document the revision lists and the request still
 * holds (the fact sheet, menus, floor plans), adopted onto the hotel or declined. No default: the
 * reviewer decides each one, but for one an earlier merge filed on the hotel. Photos are Slice 11's (their purpose and room or venue are decided there).
 */

function fileItem(file: MergeFile, input: MergeInput): HotelMergeItem {
  const key = `file:${file.id}`;
  const valueHash = input.hash(canonicalJson({ key, sha256: file.sha256 }));
  return {
    key,
    kind: "file",
    section: HOTEL_FORM_SLOT_SECTION[file.slot],
    field: null,
    audience: "internal",
    ...fileSides(file, valueHash, input.draft.decisions[key]),
    valueHash,
    isIdentity: false,
    isEditOnly: false,
    flags: [],
    suggested: null,
    match: null,
    currentHash: null,
    isMoved: false,
    needsConfirmation: false,
    isConfirmed: false,
    slot: file.slot,
    suggestedVenueType: null,
    rowKey: null,
    isShowable: false,
  };
}

/**
 * The file items of a review: the revision's documents the request still holds, as it listed them.
 *
 * @example
 * fileItems(input).map((item) => item.slot); // ["fact_sheet", "food_menu"]
 */
export function fileItems(input: MergeInput): HotelMergeItem[] {
  return input.files
    .filter((file) => file.isDocument && !file.isRemoved)
    .map((file) => fileItem(file, input));
}
