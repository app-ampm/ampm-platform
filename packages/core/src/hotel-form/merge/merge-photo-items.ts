import { canonicalJson } from "../../canonical-json";
import type { HotelFormFileSlot } from "../../schemas/hotel-form-files";
import type { HotelMergeItem } from "../../schemas/hotel-form-merge";
import type { MediaPurpose } from "../../schemas/media";
import { HOTEL_FORM_SLOT_SECTION } from "../file-lines";
import { textFlags } from "./merge-text-flags";
import { liveDecision, type MergeFile, type MergeInput } from "./merge-types";

/*
 * The review's photo items (D-200; plan §4.6 Files): each photo the revision lists and the request still
 * holds, adopted onto the hotel or declined, with no default. Its purpose defaults from its slot, and a
 * room or venue photo shows the row the hotel sent it on unless the reviewer names another. "Show to
 * clients" is allowed only when the photo's SHA-256 is in a submitted revision with a Yes to 7.5; the
 * hotel's caption is client free text, so it is shown, never written.
 */

const PHOTO_OPTIONS = ["adopt", "decline"] as const;

/** The purpose each photo slot gives a photo, until the reviewer chooses another. */
export const PHOTO_SLOT_PURPOSE: Readonly<Partial<Record<HotelFormFileSlot, MediaPurpose>>> = {
  photo_property: "property",
  photo_room: "room",
  photo_venue: "venue",
  photo_dining: "dining",
};

/** The row item a room or venue photo was sent on: `room:<row id>` or `venue:<row id>`. */
function rowKeyOf(file: MergeFile): string | null {
  if (file.rowId === null) return null;
  if (file.slot === "photo_room") return `room:${file.rowId}`;
  return file.slot === "photo_venue" ? `venue:${file.rowId}` : null;
}

function photoItem(file: MergeFile, input: MergeInput): HotelMergeItem {
  const key = `photo:${file.id}`;
  const valueHash = input.hash(canonicalJson({ key, sha256: file.sha256, rowId: file.rowId }));
  const decision = liveDecision(input.draft.decisions[key], valueHash, PHOTO_OPTIONS);
  return {
    key,
    kind: "photo",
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
    flags: file.caption === null ? [] : textFlags(file.caption),
    options: [...PHOTO_OPTIONS],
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
    rowKey: rowKeyOf(file),
    isShowable: input.showableHashes.includes(file.sha256),
  };
}

/** Whether a file is a photo the request still holds in a photo slot. */
export function isMergePhoto(file: MergeFile): boolean {
  return (
    !file.isDocument && !file.isRemoved && file.mediaId !== null && file.slot in PHOTO_SLOT_PURPOSE
  );
}

/**
 * The photo items of a review, as the revision lists them.
 *
 * @example
 * photoItems(input).filter((item) => item.isShowable); // the photos clients may see
 */
export function photoItems(input: MergeInput): HotelMergeItem[] {
  return input.files.filter(isMergePhoto).map((file) => photoItem(file, input));
}
