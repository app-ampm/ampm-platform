import { randomUUID } from "node:crypto";

import { Injectable } from "@nestjs/common";

import type { MediaOwnerType } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { PrismaService } from "../../db/prisma.service.js";
import { PhotoStore } from "./photo-store.service.js";
import { RecordPicturesRepository, type PictureOwner } from "./record-pictures.repository.js";
import { RecordPictures } from "./record-pictures.service.js";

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
 * they were taken before a byte of them is kept, and internal for good. `RecordPictures` lists them. Each has files of its
 * own, which go with it: a design's may stand in a later version too, so those are never taken off here.
 */
@Injectable()
export class RecordPhotos {
  constructor(
    private readonly prisma: PrismaService,
    private readonly photos: PhotoStore,
    private readonly pictures: RecordPicturesRepository,
    private readonly shown: RecordPictures,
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

  /**
   * Takes one off for good, its files too, once that is saved (D-448). The module that owns the record holds it in
   * `detach`, in the same transaction, and refuses there whoever may not.
   */
  async takeOff(
    { id, owner, actorId }: Pick<TakenPhoto, "id" | "owner" | "actorId">,
    detach: (tx: Tx) => Promise<void>,
  ): Promise<void> {
    const files = await this.prisma.$transaction(async (tx) => {
      await detach(tx);
      const [keys] = await this.pictures.filesOf(owner.ownerType, [owner.ownerId], tx, id);
      await this.shown.remove(owner, id, actorId, tx);
      return keys;
    });
    if (files) await this.photos.forget(files);
  }

  /**
   * Takes all that these records ever had, those taken off before too, with what they were (D-395). The files go last, and
   * a store that keeps one leaves all of it as it was, to be asked again.
   */
  async eraseAll(
    ownerType: MediaOwnerType,
    ownerIds: readonly string[],
    actorId: string,
    tx: Tx,
  ): Promise<void> {
    if (ownerIds.length === 0) return;
    const files = await this.pictures.filesOf(ownerType, ownerIds, tx);
    for (const ownerId of ownerIds) await this.shown.removeAll({ ownerType, ownerId }, actorId, tx);
    await this.photos.remove(files.flatMap((keys) => Object.values(keys)));
  }
}
