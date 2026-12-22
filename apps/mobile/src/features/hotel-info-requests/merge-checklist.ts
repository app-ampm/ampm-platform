import type { HotelMergeSummary, HotelStaffDetail, MediaAssetView } from "@ampm/core";

import { clientReadiness, type ReadinessLine } from "../hotels-admin/hotel-readiness";
import { MERGE_REVIEW_COPY } from "./merge-review-copy";

/*
 * The activation checklist a new draft hotel shows after its merge (D-198; plan §4.6 "Then"): what must
 * be true before staff switch it on. Pure: read from the hotel's staff record, its photos and the merge's
 * summary. It only informs; the switch itself is the hotel screen's.
 */

/** One line of the checklist. */
export interface ChecklistLine {
  readonly key: ReadinessLine["key"] | "sevenFive";
  readonly label: string;
  readonly isDone: boolean;
}

/**
 * The checklist for a hotel a merge created: what any hotel needs before clients see it, and no client
 * details the hotel said No to showing unless the reviewer recorded why.
 *
 * @example
 * activationChecklist(hotel, photos, summary).filter((line) => !line.isDone);
 */
export function activationChecklist(
  hotel: HotelStaffDetail,
  photos: readonly MediaAssetView[],
  summary: HotelMergeSummary,
): ChecklistLine[] {
  const sevenFive =
    summary.photoPermission === "yes" || summary.hasOverride || summary.fields.length === 0;
  return [
    ...clientReadiness({
      description: hotel.descriptionClient,
      isDestinationActive: hotel.destination.status === "active",
      hasRoomOrVenue: hotel.rooms.length + hotel.venues.length > 0,
      photos,
    }),
    { key: "sevenFive", label: MERGE_REVIEW_COPY.checklist.sevenFive, isDone: sevenFive },
  ];
}
