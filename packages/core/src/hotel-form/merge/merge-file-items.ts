import { canonicalJson } from "../../canonical-json";
import type { HotelMergeItem } from "../../schemas/hotel-form-merge";
import { HOTEL_FORM_SLOT_SECTION } from "../file-lines";
import { liveDecision, type MergeFile, type MergeInput } from "./merge-types";

/*
 * The review's file items (plan §4.6 Files): each document the revision lists and the request still
 * holds (the fact sheet, menus, floor plans), adopted onto the hotel or declined. No default: the
 * reviewer decides each one. Photos are Slice 11's (their purpose and room or venue are decided there).
 */

const FILE_OPTIONS = ["adopt", "decline"] as const;

function fileItem(file: MergeFile, input: MergeInput): HotelMergeItem {
  const key = `file:${file.id}`;
  const valueHash = input.hash(canonicalJson({ key, sha256: file.sha256 }));
  const decision = liveDecision(input.draft.decisions[key], valueHash, FILE_OPTIONS);
  return {
    key,
    kind: "file",
    section: HOTEL_FORM_SLOT_SECTION[file.slot],
    field: null,
    audience: "internal",
    current: null,
    incoming: {
      name: file.name,
      kind: file.kind,
      sizeBytes: file.sizeBytes,
      caption: file.caption,
    },
    valueHash,
    isSame: false,
    isIdentity: false,
    isEditOnly: false,
    flags: [],
    options: [...FILE_OPTIONS],
    suggested: null,
    decision,
    resolved: decision?.decision ?? null,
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
