import { Injectable } from "@nestjs/common";
import type { MediaOwnerType, MediaVisibility } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

/** The one record whose pictures are meant. */
export interface PictureOwner {
  readonly ownerType: MediaOwnerType;
  readonly ownerId: string;
}

/** A picture with the keys its links are signed for: they are SECRET and never leave the service. */
const PICTURE_SELECT = {
  id: true,
  ownerId: true,
  caption: true,
  scanStatus: true,
  rightsStatus: true,
  thumbnailKey: true,
  webKey: true,
} as const satisfies Prisma.MediaAssetSelect;

export type RecordPictureRow = Prisma.MediaAssetGetPayload<{ select: typeof PICTURE_SELECT }>;

const IN_ORDER = [
  { sortOrder: "asc" },
  { id: "asc" },
] as const satisfies Prisma.MediaAssetOrderByWithRelationInput[];

/** Queries on the pictures of records that show them as one (`RecordPictures`). */
@Injectable()
export class RecordPicturesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The pictures of each of these records, in their order. */
  list(
    ownerType: MediaOwnerType,
    ownerIds: readonly string[],
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<RecordPictureRow[]> {
    return tx.mediaAsset.findMany({
      where: { ownerType, ownerId: { in: [...ownerIds] }, kind: "image", deletedAt: null },
      orderBy: [{ ownerId: "asc" }, ...IN_ORDER],
      select: PICTURE_SELECT,
    });
  }

  /** The first picture of each of these records that has arrived, whoever may see it. */
  async firsts(
    ownerType: MediaOwnerType,
    ownerIds: readonly string[],
  ): Promise<Pick<RecordPictureRow, "ownerId" | "thumbnailKey" | "webKey">[]> {
    if (ownerIds.length === 0) return [];
    return this.prisma.mediaAsset.findMany({
      where: {
        ownerType,
        ownerId: { in: [...ownerIds] },
        kind: "image",
        scanStatus: "clean",
        thumbnailKey: { not: null },
        deletedAt: null,
      },
      orderBy: [{ ownerId: "asc" }, ...IN_ORDER],
      distinct: ["ownerId"],
      select: { ownerId: true, thumbnailKey: true, webKey: true },
    });
  }

  /** How many a record has, and the place the next one takes. */
  async tally(
    owner: PictureOwner,
    tx: Prisma.TransactionClient,
  ): Promise<{ readonly count: number; readonly next: number }> {
    const { _count, _max } = await tx.mediaAsset.aggregate({
      where: { ...owner, deletedAt: null },
      _count: true,
      _max: { sortOrder: true },
    });
    return { count: _count, next: (_max.sortOrder ?? -1) + 1 };
  }

  /** Who sees a record's pictures, all of them at once. */
  async show(
    owner: PictureOwner,
    visibility: MediaVisibility,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.mediaAsset.updateMany({
      where: { ...owner, deletedAt: null },
      data: { visibility, updatedBy: actorId },
    });
  }

  /** Takes a record's pictures away with it. */
  async removeAll(
    owner: PictureOwner,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.mediaAsset.updateMany({
      where: { ...owner, deletedAt: null },
      data: { deletedAt: new Date(), updatedBy: actorId },
    });
  }
}
