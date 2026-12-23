import { createHash } from "node:crypto";

import {
  errors,
  type MediaOwnerType,
  type MediaRightsStatus,
  type MediaVisibility,
} from "@ampm/core";

import { PUBLISHABLE_RIGHTS } from "./media-content.js";
import type { MediaAssetRow, MediaGalleryRow } from "./media.repository.js";

/* The rules of gallery media that need no database (Module N): what may be shown, and how a row is audited. */

/** A short, stable hex hash of an import reference — the deterministic half of an imported image's key. */
function refHash(ref: string): string {
  return createHash("sha256").update(ref).digest("hex").slice(0, 32);
}

/** An imported image's object key: one per (owner, ref), the importer's idempotency handle. */
export function importedImageKey(ownerType: MediaOwnerType, ownerId: string, ref: string): string {
  return `${ownerType}/${ownerId}/import-${refHash(ref)}`;
}

/** The rights-and-visibility image audited on a media change — the fields GP-20 compliance turns on. */
export function rightsImage(row: MediaAssetRow): Record<string, unknown> {
  return {
    visibility: row.visibility,
    rightsStatus: row.rightsStatus,
    consentSourceProjectId: row.consentSourceProjectId,
    consentDocumentId: row.consentDocumentId,
  };
}

/** A gallery row that has both derivatives and publishable rights — ready to serve to a client (AC-24.1). */
export type GalleryReadyRow = MediaGalleryRow & { thumbnailKey: string; webKey: string };

export function isGalleryReady(row: MediaGalleryRow): row is GalleryReadyRow {
  // Defence in depth: the visibility scope already excludes non-publishable rows, but a client gallery
  // re-checks the GP-20 rights gate and that the derivatives exist before it ever signs a link.
  return (
    PUBLISHABLE_RIGHTS.has(row.rightsStatus) && row.thumbnailKey !== null && row.webKey !== null
  );
}

/**
 * GP-20 / AC-24.3: client, demo or public visibility needs owned, licensed or consent_obtained rights.
 * An allowlist, so a future rights status is non-publishable until explicitly permitted (fail closed).
 */
export function assertPublishable(
  visibility: MediaVisibility,
  rightsStatus: MediaRightsStatus,
): void {
  const isPublic = visibility === "client" || visibility === "demo" || visibility === "public";
  if (isPublic && !PUBLISHABLE_RIGHTS.has(rightsStatus)) {
    throw errors.conflict(
      "Clients can see this only once its rights are on file: owned, licensed or with consent",
    );
  }
}
