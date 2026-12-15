import { hotelFormUploadLimits } from "@ampm/core";

import type { FileUsage } from "../hotel-form/hotel-form-file-budgets.repository.js";
import type { FileRow } from "../hotel-form/hotel-form-files.repository.js";
import { FORM_EARLIER } from "./hotel-form-draft-fixtures.js";
import { FORM_NOW, FORM_PERSON_ID, FORM_REQUEST_ID } from "./hotel-form-fixtures.js";

/* The hotel form's files as the specs build them (D-197): synthetic names and ids only. */

export const FILE_A = "0192f1a0-0000-7000-8000-0000000000f1";
export const FILE_B = "0192f1a0-0000-7000-8000-0000000000f2";
export const DOC_ID = "0192f1a0-0000-7000-8000-0000000000e1";
export const MEDIA_ID = "0192f1a0-0000-7000-8000-0000000000e2";

/** A kept file of the request, sent by the person signed in unless overridden. */
export function formFile(overrides: Partial<FileRow> = {}): FileRow {
  return {
    id: FILE_A,
    requestId: FORM_REQUEST_ID,
    slot: "fact_sheet",
    rowId: null,
    originalName: "fact-sheet.pdf",
    declaredSizeBytes: 2048,
    declaredType: "application/pdf",
    status: "stored",
    rejectionReason: null,
    detectedType: "pdf",
    sizeBytes: 2048,
    sha256: "a".repeat(64),
    replacesFileId: null,
    documentId: null,
    mediaId: null,
    caption: null,
    uploadedByPersonId: FORM_PERSON_ID,
    registeredUntil: FORM_NOW,
    contentStartedAt: null,
    storedAt: FORM_EARLIER,
    createdAt: FORM_EARLIER,
    uploadedByName: "Synthetic Person",
    ...overrides,
  };
}

/** The upload limits as configured by default. */
export const UPLOAD_LIMITS = hotelFormUploadLimits.parse({});

/** A request whose files use none of their budgets. */
export const NO_USAGE: FileUsage = {
  livePhotos: 0,
  liveDocuments: 0,
  retainedBytes: 0,
  removalsToday: 0,
  oldestRemovalToday: null,
  personBytes: 0,
};
