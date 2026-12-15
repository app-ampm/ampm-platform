import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { MEDIA_SELECT, type MediaAssetRow } from "./media.repository.js";

/*
 * The hotel form's photos (D-197 §3): request-owned media the staff media routes never reach by id
 * (MediaRepository leaves owner type `hotel_info_request` out). Each is created by the form's intake and
 * reached only through its owner, which the caller checked; the SECRET keys are answered for signing
 * and never leave the service.
 */

/** A hotel form photo's asset (D-197 §3): its request, its file, its keys and what was kept. */
export interface IntakePhotoWrite {
  readonly requestId: string;
  readonly intakeFileId: string;
  readonly storageKey: string;
  readonly webKey: string;
  readonly thumbnailKey: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
}

@Injectable()
export class MediaIntakeRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * A photo a hotel person sent through the form (D-197 §3), owned by its request: internal,
   * `consent_required`, clean, with no uploader and its form file as `intake_file_id`.
   */
  createIntake(data: IntakePhotoWrite, tx: Prisma.TransactionClient): Promise<MediaAssetRow> {
    return tx.mediaAsset.create({
      data: {
        ownerType: "hotel_info_request",
        ownerId: data.requestId,
        kind: "image",
        storageKey: data.storageKey,
        webKey: data.webKey,
        thumbnailKey: data.thumbnailKey,
        mimeType: data.mimeType,
        sizeBytes: data.sizeBytes,
        scanStatus: "clean",
        visibility: "internal",
        rightsStatus: "consent_required",
        uploadedBy: null,
        intakeFileId: data.intakeFileId,
      },
      select: MEDIA_SELECT,
    });
  }

  /**
   * The thumbnail keys of an owner's clean, live assets among `ids` (SECRET: for signing, never answered),
   * by asset id; an asset of another owner, not clean or without a thumbnail is left out.
   */
  async ownedThumbnailKeys(
    ownerType: MediaAssetRow["ownerType"],
    ownerId: string,
    ids: readonly string[],
  ): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const rows = await this.prisma.mediaAsset.findMany({
      where: {
        id: { in: [...ids] },
        ownerType,
        ownerId,
        deletedAt: null,
        scanStatus: "clean",
        thumbnailKey: { not: null },
      },
      select: { id: true, thumbnailKey: true },
    });
    return new Map(rows.flatMap((row) => (row.thumbnailKey ? [[row.id, row.thumbnailKey]] : [])));
  }

  /** The original's key of an owner's clean, live asset (SECRET), or null when there is none. */
  async ownedOriginalKey(
    id: string,
    ownerType: MediaAssetRow["ownerType"],
    ownerId: string,
  ): Promise<string | null> {
    const row = await this.prisma.mediaAsset.findFirst({
      where: { id, ownerType, ownerId, deletedAt: null, scanStatus: "clean" },
      select: { storageKey: true },
    });
    return row?.storageKey ?? null;
  }
}
