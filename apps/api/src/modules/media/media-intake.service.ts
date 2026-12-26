import { createHash } from "node:crypto";

import { Injectable } from "@nestjs/common";
import type { ContentKind } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { MediaIntakeRepository } from "./media-intake.repository.js";
import { MediaRepository, type MediaAssetRow } from "./media.repository.js";
import { PhotoStore } from "./photo-store.service.js";

/** A photo sent through the hotel form, to keep for its request (D-197 §3). */
export interface PhotoIntakeInput {
  /** The request that owns it (owner type `hotel_info_request`). */
  readonly requestId: string;
  /** The hotel form's file the photo keeps: the asset's `intake_file_id`. */
  readonly intakeFileId: string;
  readonly bytes: Buffer;
  /** The largest file its slot takes; over it is refused as `over_cap`. */
  readonly capBytes: number;
  /** Where to keep the photo, planned by the caller before any byte is written (its sweep's orphans). */
  readonly storageKey: string;
}

/** A kept photo: its asset, the bytes kept as its original, their SHA-256 (hex) and their kind. */
export interface KeptPhoto {
  readonly asset: MediaAssetRow;
  readonly kept: Buffer;
  readonly sha256: string;
  readonly kind: ContentKind;
}

/**
 * The hotel form's photos (D-197 §3; plan §4.5 "Check and store"): what a hotel person sends is checked,
 * scanned and kept as a request-owned media asset, internal, `consent_required` and clean, with no
 * uploader (a hotel person is never a user) and the form's file as its `intake_file_id`. Unlike a staff
 * upload, its original is not kept as sent (`PhotoStore`). Everything that can refuse the photo runs before
 * a byte is written; the bytes are then written under the planned key, and the row, its audit and the
 * caller's attach step commit in one transaction; if that fails the bytes are removed again.
 */
@Injectable()
export class MediaIntakeService {
  constructor(
    private readonly repo: MediaRepository,
    private readonly intake: MediaIntakeRepository,
    private readonly audit: AuditService,
    private readonly photos: PhotoStore,
  ) {}

  async storePhoto(
    { requestId, intakeFileId, bytes, capBytes, storageKey }: PhotoIntakeInput,
    attach: (photo: KeptPhoto, tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<KeptPhoto> {
    const checked = await this.photos.check(bytes, capBytes, "hotel_info_request");
    const { kind, mimeType, renditions } = checked;
    const { original } = renditions;
    const sha256 = createHash("sha256").update(original).digest("hex");
    return this.photos.keep(checked, storageKey, (keys) =>
      this.repo.transaction(async (tx) => {
        const row = { requestId, intakeFileId, ...keys, mimeType, sizeBytes: original.length };
        const asset = await this.intake.createIntake(row, tx);
        await this.auditCreate(asset, tx);
        const photo = { asset, kept: original, sha256, kind };
        await attach(photo, tx);
        return photo;
      }),
    );
  }

  private async auditCreate(asset: MediaAssetRow, tx: Prisma.TransactionClient): Promise<void> {
    await this.audit.record(
      {
        action: "create",
        entityType: "media_asset",
        entityId: asset.id,
        before: {},
        after: {
          ownerType: asset.ownerType,
          ownerId: asset.ownerId,
          kind: asset.kind,
          mimeType: asset.mimeType,
          sizeBytes: asset.sizeBytes,
          scanStatus: asset.scanStatus,
          visibility: asset.visibility,
          rightsStatus: asset.rightsStatus,
        },
        maskImages: false,
      },
      tx,
    );
  }
}
