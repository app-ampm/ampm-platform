import { createHash } from "node:crypto";

import { Inject, Injectable } from "@nestjs/common";
import { CONTENT_KINDS, isAppError, type ContentKind } from "@ampm/core";

import { AppLogger } from "../../common/logger.service.js";
import {
  infectedRefusal,
  loggableDetail,
  overCapRefusal,
  uploadRefusal,
} from "../../common/upload-refusal.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { AV_SCANNER, type AvScanner } from "../../storage/av-scanner.js";
import { IMAGE_PROCESSOR, type ImageProcessor } from "../../storage/image.processor.js";
import { STORAGE_ADAPTER, type StorageAdapter } from "../../storage/storage.types.js";
import { inspectContent } from "../documents/content/inspect-content.js";
import { thumbnailKeyOf, THUMBNAIL_MAX_EDGE, webKeyOf, WEB_MAX_EDGE } from "./media-content.js";
import { MediaIntakeRepository } from "./media-intake.repository.js";
import { MediaRepository, type MediaAssetRow } from "./media.repository.js";

/** The longest edge a photo a hotel person sends is kept at (plan §4.5: the browser downscales to it). */
export const INTAKE_MAX_EDGE = 2560;

/** What a photo a hotel person sends may be (plan §4.5): JPEG, PNG or WebP, never GIF or video. */
const INTAKE_PHOTO_KINDS: ReadonlySet<ContentKind> = new Set(["jpeg", "png", "webp"]);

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

/** The three renditions a photo is kept as, all stripped of metadata. */
interface PhotoRenditions {
  readonly original: Buffer;
  readonly web: Buffer;
  readonly thumbnail: Buffer;
}

/**
 * The hotel form's photos (D-197 §3; plan §4.5 "Check and store"): what a hotel person sends is checked,
 * scanned and kept as a request-owned media asset, internal, `consent_required` and clean, with no
 * uploader (a hotel person is never a user) and the form's file as its `intake_file_id`. Unlike a staff
 * upload, its original is not kept as sent: outsiders' photos are stripped at intake (D-187 §4), so the
 * original is turned upright, stripped of every metadata block and bounded to 2,560 px, and the web and
 * thumbnail renditions are made from it, one image at a time through the shared queue. Everything that
 * can refuse the photo runs before a byte is written; the bytes are then written under the planned key,
 * and the row, its audit and the caller's attach step commit in one transaction; if that fails the bytes
 * are removed again.
 */
@Injectable()
export class MediaIntakeService {
  constructor(
    private readonly repo: MediaRepository,
    private readonly intake: MediaIntakeRepository,
    private readonly audit: AuditService,
    @Inject(STORAGE_ADAPTER) private readonly storage: StorageAdapter,
    @Inject(AV_SCANNER) private readonly scanner: AvScanner,
    @Inject(IMAGE_PROCESSOR) private readonly images: ImageProcessor,
    private readonly logger: AppLogger,
  ) {}

  async storePhoto(
    input: PhotoIntakeInput,
    attach: (photo: KeptPhoto, tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<KeptPhoto> {
    const kind = await this.kindOf(input.bytes);
    if (input.bytes.length > input.capBytes) throw overCapRefusal(input.capBytes);
    if ((await this.scanner.scan(input.bytes)) !== "clean") throw infectedRefusal();
    const renditions = await this.render(input.bytes);
    const mimeType = CONTENT_KINDS[kind].mimeType;
    const keys = [input.storageKey, webKeyOf(input.storageKey), thumbnailKeyOf(input.storageKey)];
    await this.storage.putObject(keys[0]!, renditions.original, mimeType);
    await this.storage.putObject(keys[1]!, renditions.web, mimeType);
    await this.storage.putObject(keys[2]!, renditions.thumbnail, mimeType);
    try {
      return await this.repo.transaction(async (tx) => {
        const asset = await this.intake.createIntake(
          {
            requestId: input.requestId,
            intakeFileId: input.intakeFileId,
            storageKey: input.storageKey,
            webKey: keys[1]!,
            thumbnailKey: keys[2]!,
            mimeType,
            sizeBytes: renditions.original.length,
          },
          tx,
        );
        await this.auditCreate(asset, tx);
        const sha256 = createHash("sha256").update(renditions.original).digest("hex");
        const photo = { asset, kept: renditions.original, sha256, kind };
        await attach(photo, tx);
        return photo;
      });
    } catch (error) {
      // Nothing committed, so keep no bytes: an orphan object would outlive every record that names it.
      await Promise.all(keys.map((key) => this.storage.deleteObject(key)));
      throw error;
    }
  }

  /** The photo's kind, by its bytes, among JPEG, PNG and WebP; a refusal is logged with its rule only. */
  private async kindOf(bytes: Buffer): Promise<ContentKind> {
    const result = await inspectContent(bytes, INTAKE_PHOTO_KINDS);
    if (result.ok) return result.kind;
    this.logger.info("upload.refused", {
      reason: result.reason,
      detail: loggableDetail(result.detail),
      ownerType: "hotel_info_request",
      sizeBytes: bytes.length,
    });
    throw uploadRefusal(result.reason);
  }

  /**
   * The kept original and its renditions, in memory and one after the other (the process works on one
   * image at a time). A refusal of the image itself (over the pixel limit) keeps its wording; bytes that
   * will not decode are refused.
   */
  private async render(bytes: Buffer): Promise<PhotoRenditions> {
    try {
      const original = await this.images.derive(bytes, INTAKE_MAX_EDGE);
      const web = await this.images.derive(original, WEB_MAX_EDGE);
      const thumbnail = await this.images.derive(original, THUMBNAIL_MAX_EDGE);
      return { original, web, thumbnail };
    } catch (error) {
      if (isAppError(error)) throw error;
      throw uploadRefusal("image_undecodable");
    }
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
