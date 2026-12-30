import { Injectable } from "@nestjs/common";
import type { MediaOwnerType, MediaVisibility } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { PUBLISHABLE_RIGHTS } from "./media-content.js";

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

const SHOWN_SELECT = {
  id: true,
  ownerId: true,
  caption: true,
  thumbnailKey: true,
  webKey: true,
} as const satisfies Prisma.MediaAssetSelect;

export type ShownPictureRow = Prisma.MediaAssetGetPayload<{ select: typeof SHOWN_SELECT }>;

/** What a picture is, whoever's list it is in. */
const COPIED_SELECT = {
  kind: true,
  storageKey: true,
  thumbnailKey: true,
  webKey: true,
  mimeType: true,
  sizeBytes: true,
  scanStatus: true,
  caption: true,
  rightsStatus: true,
} as const satisfies Prisma.MediaAssetSelect;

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

  /** Those of these records' pictures that an audience may see, each record's in order; with `isFirst`, its first alone. */
  async shown(
    ownerType: MediaOwnerType,
    ownerIds: readonly string[],
    visibilities: readonly MediaVisibility[],
    isFirst: boolean,
  ): Promise<ShownPictureRow[]> {
    if (ownerIds.length === 0) return [];
    return this.prisma.mediaAsset.findMany({
      where: {
        ownerType,
        ownerId: { in: [...ownerIds] },
        kind: "image",
        scanStatus: "clean",
        visibility: { in: [...visibilities] },
        rightsStatus: { in: [...PUBLISHABLE_RIGHTS] },
        deletedAt: null,
      },
      orderBy: [{ ownerId: "asc" }, ...IN_ORDER],
      ...(isFirst && { distinct: ["ownerId"] }),
      select: SHOWN_SELECT,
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

  /** Writes down a photo that is checked and kept already; the team alone sees it. */
  async addKept(
    photo: PictureOwner &
      Pick<
        Prisma.MediaAssetUncheckedCreateInput,
        "id" | "storageKey" | "webKey" | "thumbnailKey" | "mimeType" | "sizeBytes"
      >,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const is = { kind: "image", scanStatus: "clean", visibility: "internal" } as const;
    const by = { uploadedBy: actorId, createdBy: actorId };
    await tx.mediaAsset.create({ data: { ...photo, ...is, ...by }, select: { id: true } });
  }

  /** Where the files are of what these records have, or ever had; of one alone when it is named. */
  filesOf(
    ownerType: MediaOwnerType,
    ownerIds: readonly string[],
    tx: Prisma.TransactionClient,
    id?: string,
  ): Promise<
    Pick<Prisma.MediaAssetGetPayload<object>, "storageKey" | "webKey" | "thumbnailKey">[]
  > {
    return tx.mediaAsset.findMany({
      where: { ownerType, ownerId: { in: [...ownerIds] }, ...(id !== undefined && { id }) },
      select: { storageKey: true, webKey: true, thumbnailKey: true },
    });
  }

  /** Writes another record's pictures down for this one, as the team's own again; only those that arrived. */
  async copy(
    from: PictureOwner,
    to: PictureOwner,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<number> {
    const rows = await tx.mediaAsset.findMany({
      where: { ...from, kind: "image", scanStatus: "clean", deletedAt: null },
      orderBy: [...IN_ORDER],
      select: COPIED_SELECT,
    });
    const by = { visibility: "internal", uploadedBy: actorId, createdBy: actorId } as const;
    const { count } = await tx.mediaAsset.createMany({
      data: rows.map((row, sortOrder) => ({ ...row, ...to, ...by, sortOrder })),
    });
    return count;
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
