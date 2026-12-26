import { Injectable } from "@nestjs/common";
import {
  errors,
  LOST_ITEM_PHOTO_MAX_BYTES,
  MAX_LOST_ITEM_PHOTOS,
  type WeddingLostProperty,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import type { PictureOwner } from "../media/record-pictures.repository.js";
import { RecordPhotos } from "../media/record-photos.service.js";
import { RecordPictures } from "../media/record-pictures.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { LostPropertyBoard } from "./lost-property-board.service.js";
import { LOST_ITEM_PHOTOS } from "./lost-property-keys.js";
import { LostPropertyRepository, type LostItemAt } from "./lost-property.repository.js";

export interface LostPhotoAt extends LostItemAt {
  readonly photoId: string;
}

const TOO_MANY = `${MAX_LOST_ITEM_PHOTOS} photos at most`;

const ownerOf = ({ itemId }: LostItemAt): PictureOwner => ({
  ownerType: LOST_ITEM_PHOTOS,
  ownerId: itemId,
});

/** The photos of something that was found (D-425): the team's alone. A photo has the id it got where it was taken. */
@Injectable()
export class LostPropertyPhotos {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly items: LostPropertyRepository,
    private readonly kept: RecordPhotos,
    private readonly pictures: RecordPictures,
    private readonly board: LostPropertyBoard,
  ) {}

  async add(
    principal: Principal,
    access: Access,
    at: LostPhotoAt,
    bytes: Buffer,
  ): Promise<WeddingLostProperty> {
    const { projectId, photoId } = at;
    await this.records.requireOpen(principal, access, projectId);
    // Before anything is made of the bytes; asked again once the wedding is held.
    if (await this.isWanted(at)) {
      const photo = { id: photoId, owner: ownerOf(at), projectId, bytes };
      const by = { actorId: staffId(principal), capBytes: LOST_ITEM_PHOTO_MAX_BYTES };
      await this.kept.keep({ ...photo, ...by }, async (tx) => {
        await this.records.hold(projectId, tx);
        return this.isWanted(at);
      });
    }
    return this.board.read(projectId);
  }

  async remove(
    principal: Principal,
    access: Access,
    at: LostPhotoAt,
  ): Promise<WeddingLostProperty> {
    const { projectId, photoId } = at;
    await this.records.requireOpen(principal, access, projectId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      if (!(await this.items.find(at, tx))) throw errors.notFound();
      await this.pictures.remove(ownerOf(at), photoId, staffId(principal), tx);
    });
    return this.board.read(projectId);
  }

  /** Whether it is still to be kept: false for one that was sent before. */
  private async isWanted(at: LostPhotoAt): Promise<boolean> {
    if (!(await this.items.find(at))) throw errors.notFound();
    const there = await this.pictures.list(LOST_ITEM_PHOTOS, [at.itemId]);
    if (there.some(({ id }) => id === at.photoId)) return false;
    if (there.length >= MAX_LOST_ITEM_PHOTOS) throw errors.conflict(TOO_MANY);
    return true;
  }
}
