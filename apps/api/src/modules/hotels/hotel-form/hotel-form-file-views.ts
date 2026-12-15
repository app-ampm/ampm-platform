import {
  contentKind,
  hotelFormFileRejection,
  hotelFormFileStatus,
  type HotelFormFileView,
} from "@ampm/core";

import type { FileRow } from "./hotel-form-files.repository.js";

/**
 * A file as the page sees it (D-197 §3): never its keys, its checksum or the ids of what keeps it; its
 * sender by name only (none once they withdrew their privacy notice consent), and whether it was the
 * person signed in. A kept photo carries its signed thumbnail when one was made for it.
 *
 * @example
 * const view = fileViewOf(row, session.personId, thumbnails.get(row.mediaId ?? "") ?? null);
 */
export function fileViewOf(
  row: FileRow,
  personId: string,
  thumbnailUrl: string | null,
): HotelFormFileView {
  // Removed and expired files are not on the form: the parse refuses them.
  const status = hotelFormFileStatus.parse(row.status);
  const kind = contentKind.safeParse(row.detectedType);
  const rejection = hotelFormFileRejection.safeParse(row.rejectionReason);
  return {
    id: row.id,
    slot: row.slot,
    rowId: row.rowId,
    name: row.originalName,
    caption: row.caption,
    status,
    rejection: rejection.success ? rejection.data : null,
    sizeBytes: row.sizeBytes ?? row.declaredSizeBytes,
    kind: kind.success ? kind.data : null,
    uploadedBy: row.uploadedByName,
    isYours: row.uploadedByPersonId === personId,
    registeredAt: row.createdAt.toISOString(),
    storedAt: row.storedAt?.toISOString() ?? null,
    replacesFileId: row.replacesFileId,
    thumbnailUrl,
  };
}

/** Where a request's file keeps its bytes: planned before any byte is written (D-197 §1). */
export function fileStorageKey(requestId: string, fileId: string): string {
  return `hotel_info_request/${requestId}/files/${fileId}`;
}
