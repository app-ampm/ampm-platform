import type { HotelMergeSummary, HotelStaffDetail, MediaAssetView } from "@ampm/core";

import { MERGE_REVIEW_COPY } from "./merge-review-copy";

/*
 * The activation checklist a new draft hotel shows after its merge (D-198; plan §4.6 "Then"): what must
 * be true before staff switch it on. Pure: read from the hotel's staff record, its photos and the merge's
 * summary. It only informs; the switch itself is the hotel screen's.
 */

/** One line of the checklist. */
export interface ChecklistLine {
  readonly key: "description" | "destination" | "roomOrVenue" | "photo" | "sevenFive";
  readonly label: string;
  readonly isDone: boolean;
}

/**
 * A photo clients can see: a clean image, not internal, and not still waiting for a guest's consent.
 *
 * @example
 * isClientPhoto(asset); // true for a clean licensed image shown to clients
 */
export function isClientPhoto(asset: MediaAssetView): boolean {
  return (
    asset.kind === "image" &&
    asset.scanStatus === "clean" &&
    asset.visibility !== "internal" &&
    asset.rightsStatus !== "consent_required"
  );
}

/**
 * The checklist for a hotel a merge created: a client description, an active destination, a room or a
 * venue, a photo shown to clients, and no client details the hotel said No to showing unless the reviewer
 * recorded why.
 *
 * @example
 * activationChecklist(hotel, photos, summary).filter((line) => !line.isDone);
 */
export function activationChecklist(
  hotel: HotelStaffDetail,
  photos: readonly MediaAssetView[],
  summary: HotelMergeSummary,
): ChecklistLine[] {
  const copy = MERGE_REVIEW_COPY.checklist;
  const sevenFive =
    summary.photoPermission === "yes" || summary.hasOverride || summary.fields.length === 0;
  return [
    {
      key: "description",
      label: copy.description,
      isDone: (hotel.descriptionClient ?? "").trim() !== "",
    },
    { key: "destination", label: copy.destination, isDone: hotel.destination.status === "active" },
    {
      key: "roomOrVenue",
      label: copy.roomOrVenue,
      isDone: hotel.rooms.length + hotel.venues.length > 0,
    },
    { key: "photo", label: copy.photo, isDone: photos.some(isClientPhoto) },
    { key: "sevenFive", label: copy.sevenFive, isDone: sevenFive },
  ];
}
