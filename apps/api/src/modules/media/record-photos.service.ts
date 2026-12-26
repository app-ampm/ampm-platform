import { randomUUID } from "node:crypto";

import { Injectable } from "@nestjs/common";

import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { PrismaService } from "../../db/prisma.service.js";
import { PhotoStore } from "./photo-store.service.js";
import { RecordPicturesRepository, type PictureOwner } from "./record-pictures.repository.js";

/** A photo somebody of the team took for a record. */
export interface TakenPhoto {
  /** The id whoever took it gave it. */
  readonly id: string;
  readonly owner: PictureOwner;
  readonly projectId: string;
  readonly bytes: Buffer;
  /** The largest it may be as it is sent. */
  readonly capBytes: number;
  readonly actorId: string;
}

type Tx = Prisma.TransactionClient;

/**
 * The photos the team takes for a record of its own, such as an incident (D-416): checked, scanned and stripped of where
 * they were taken before a byte of them is kept, and internal for good. `RecordPictures` lists them and takes them off.
 */
@Injectable()
export class RecordPhotos {
  constructor(
    private readonly prisma: PrismaService,
    private readonly photos: PhotoStore,
    private readonly pictures: RecordPicturesRepository,
    private readonly audit: AuditService,
  ) {}

  /**
   * Keeps one. The module that owns the record writes down what is its own in `attach`, in the same transaction, and
   * answers false when the photo isn't wanted any more: nothing of it is then left.
   */
  async keep(photo: TakenPhoto, attach: (tx: Tx) => Promise<boolean>): Promise<void> {
    const { id, owner, projectId, bytes, capBytes, actorId } = photo;
    const checked = await this.photos.check(bytes, capBytes, owner.ownerType);
    const { mimeType, renditions } = checked;
    const storageKey = `${owner.ownerType}/${owner.ownerId}/${randomUUID()}`;
    await this.photos.keep(
      checked,
      storageKey,
      (keys) =>
        this.prisma.$transaction(async (tx) => {
          if (!(await attach(tx))) return false;
          const sizeBytes = renditions.original.length;
          await this.pictures.addKept({ id, ...owner, ...keys, mimeType, sizeBytes }, actorId, tx);
          const event = { action: "create", entityType: "media_asset", entityId: id } as const;
          await this.audit.record({ ...event, projectId, after: { ...owner } }, tx);
          return true;
        }),
      Boolean,
    );
  }
}
