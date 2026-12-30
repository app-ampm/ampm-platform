import { errors, type MediaAssetView, type MediaGalleryItem } from "@ampm/core";

import { requestContext } from "../../common/request-context.js";
import type { GalleryReadyRow } from "./media-rules.js";
import type { MediaAssetRow } from "./media.repository.js";
import { mediumKeyOf } from "./photo-copies.js";

/**
 * Maps a repository row to the staff media view. The return type is the @ampm/core view, so TypeScript
 * rejects any extra field — the structural guarantee, alongside the repository's key-free select, that the
 * SECRET object keys (storage_key / thumbnail_key / web_key) can never reach a response (security.md).
 */
export function toMediaAssetView(row: MediaAssetRow): MediaAssetView {
  // The staff media routes never reach a hotel form photo while its request holds it (MediaRepository's
  // staff lookups leave them out); one a merge adopted is the hotel's, with no staff uploader (D-200).
  if (row.ownerType === "hotel_info_request") {
    throw errors.internal("A hotel form photo reached the staff media view");
  }
  return {
    id: row.id,
    ownerType: row.ownerType,
    ownerId: row.ownerId,
    kind: row.kind,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    scanStatus: row.scanStatus,
    caption: row.caption,
    sortOrder: row.sortOrder,
    visibility: row.visibility,
    rightsStatus: row.rightsStatus,
    consentSourceProjectId: row.consentSourceProjectId,
    consentDocumentId: row.consentDocumentId,
    uploadedBy: row.uploadedBy,
    purpose: row.purpose,
    subjectType: row.subjectType,
    subjectId: row.subjectId,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * A photo of a gallery as whoever may see it gets it: a signed link to each of its copies, and no key. The middle copy
 * is named only to an app that takes new fields.
 */
export function toGalleryItem(
  { id, kind, caption, purpose, subjectId, thumbnailKey, webKey }: GalleryReadyRow,
  sign: (key: string) => string,
): MediaGalleryItem {
  return {
    ...{ id, kind, caption, purpose, subjectId },
    thumbnailUrl: sign(thumbnailKey),
    ...(requestContext.get()?.takesNewFields ? { mediumUrl: sign(mediumKeyOf(webKey)) } : {}),
    webUrl: sign(webKey),
  };
}
