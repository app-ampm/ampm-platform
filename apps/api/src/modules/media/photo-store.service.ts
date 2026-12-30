import { Inject, Injectable } from "@nestjs/common";
import { CONTENT_KINDS, isAppError, type ContentKind } from "@ampm/core";

import { AppLogger } from "../../common/logger.service.js";
import {
  infectedRefusal,
  loggableDetail,
  overCapRefusal,
  uploadRefusal,
} from "../../common/upload-refusal.js";
import { AV_SCANNER, type AvScanner } from "../../storage/av-scanner.js";
import { IMAGE_PROCESSOR, type ImageProcessor } from "../../storage/image.processor.js";
import { STORAGE_ADAPTER, type StorageAdapter } from "../../storage/storage.types.js";
import { inspectContent } from "../documents/content/inspect-content.js";
import {
  copyKeysOf,
  everyCopyOf,
  makeCopies,
  storeCopies,
  type CopyKeys,
  type PhotoCopies,
} from "./photo-copies.js";

/** The longest edge a photo somebody sends is kept at (hotel form plan §4.5). */
export const INTAKE_MAX_EDGE = 2560;

/** What such a photo may be (plan §4.5): JPEG, PNG or WebP, never GIF or video. */
const PHOTO_KINDS: ReadonlySet<ContentKind> = new Set(["jpeg", "png", "webp"]);

/** What a photo is kept as, all stripped of metadata. */
interface PhotoRenditions {
  readonly original: Buffer;
  readonly copies: PhotoCopies;
}

/** A photo that may be kept: what its bytes are, and what is kept of them. */
export interface CheckedPhoto {
  readonly kind: ContentKind;
  readonly mimeType: string;
  readonly renditions: PhotoRenditions;
}

/** Where a kept photo's bytes are. SECRET: for signing, never answered. */
export interface PhotoKeys extends CopyKeys {
  readonly storageKey: string;
}

/**
 * A photo as it is kept when it comes from a camera (D-197 §3, D-416): its original isn't kept as sent, for the file of a
 * photo says where it was taken. It is turned upright, stripped of every metadata block and bounded to 2,560 px, and
 * what the pages show is made from that, one image at a time through the shared queue.
 */
@Injectable()
export class PhotoStore {
  constructor(
    @Inject(STORAGE_ADAPTER) private readonly storage: StorageAdapter,
    @Inject(AV_SCANNER) private readonly scanner: AvScanner,
    @Inject(IMAGE_PROCESSOR) private readonly images: ImageProcessor,
    private readonly logger: AppLogger,
  ) {}

  /** Everything that can refuse a photo: what it is by its bytes, its size, the scan, and that it can be drawn. */
  async check(bytes: Buffer, capBytes: number, ownerType: string): Promise<CheckedPhoto> {
    const kind = await this.kindOf(bytes, ownerType);
    if (bytes.length > capBytes) throw overCapRefusal(capBytes);
    if ((await this.scanner.scan(bytes)) !== "clean") throw infectedRefusal();
    const renditions = await this.render(bytes);
    return { kind, mimeType: CONTENT_KINDS[kind].mimeType, renditions };
  }

  /**
   * Keeps the bytes under a key the caller planned, then has it write the photo down. Bytes nobody wrote down go again:
   * when that fails, and when what it answers says that the photo wasn't wanted any more.
   */
  async keep<T>(
    { renditions, mimeType }: CheckedPhoto,
    storageKey: string,
    writeDown: (keys: PhotoKeys) => Promise<T>,
    isWanted: (written: T) => boolean = () => true,
  ): Promise<T> {
    let isKept = false;
    try {
      await this.storage.putObject(storageKey, renditions.original, mimeType);
      await storeCopies(this.storage, storageKey, renditions.copies);
      const written = await writeDown({ storageKey, ...copyKeysOf(storageKey) });
      isKept = isWanted(written);
      return written;
    } finally {
      if (!isKept) await this.remove([storageKey]);
    }
  }

  /**
   * Takes the files of a photo that was taken off its record, once that is saved. One the store doesn't give up now is
   * logged without its key: nothing names it any more, so nobody is shown it.
   */
  async forget(storageKey: string): Promise<void> {
    try {
      await this.remove([storageKey]);
    } catch (error) {
      this.logger.warn("media.photo_bytes_failed", { error: String(error).slice(0, 200) });
    }
  }

  /** Takes these photos' files, their copies too, or fails; one that is gone already is no fault. */
  async remove(storageKeys: readonly string[]): Promise<void> {
    const files = storageKeys.flatMap((key) => [key, ...everyCopyOf(key)]);
    await Promise.all(files.map((key) => this.storage.deleteObject(key)));
  }

  /** The photo's kind, by its bytes, among JPEG, PNG and WebP; a refusal is logged with its rule only. */
  private async kindOf(bytes: Buffer, ownerType: string): Promise<ContentKind> {
    const result = await inspectContent(bytes, PHOTO_KINDS);
    if (result.ok) return result.kind;
    this.logger.info("upload.refused", {
      reason: result.reason,
      detail: loggableDetail(result.detail),
      ownerType,
      sizeBytes: bytes.length,
    });
    throw uploadRefusal(result.reason);
  }

  /** In memory and one after the other. A refusal of the image itself (over the pixel limit) keeps its wording. */
  private async render(bytes: Buffer): Promise<PhotoRenditions> {
    try {
      const original = await this.images.derive(bytes, INTAKE_MAX_EDGE);
      return { original, copies: await makeCopies(this.images, original) };
    } catch (error) {
      if (isAppError(error)) throw error;
      throw uploadRefusal("image_undecodable");
    }
  }
}
