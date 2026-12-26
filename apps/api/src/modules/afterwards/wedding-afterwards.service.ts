import { Injectable } from "@nestjs/common";
import {
  errors,
  type GalleryLink,
  type GalleryRequest,
  type WeddingFeedback,
  type WeddingGallery,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { GALLERY } from "./afterwards-keys.js";
import { AfterwardsNotices } from "./afterwards-notices.js";
import { AfterwardsRepository } from "./afterwards.repository.js";
import { toWeddingFeedback } from "./afterwards.view.js";

const isSame = (one: GalleryLink | null, other: GalleryLink | null): boolean =>
  one?.url === other?.url && one?.note === other?.note;

/**
 * The team's side of what a family has once its wedding is over (D-428): the address of its photos, put in while the
 * wedding is being closed, and what the family told AMPM.
 */
@Injectable()
export class WeddingAfterwards {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly after: AfterwardsRepository,
    private readonly audit: AuditService,
    private readonly notices: AfterwardsNotices,
  ) {}

  async gallery(principal: Principal, access: Access, projectId: string): Promise<WeddingGallery> {
    await this.records.require(principal, access, projectId);
    return { gallery: await this.after.gallery(projectId) };
  }

  async feedback(
    principal: Principal,
    access: Access,
    projectId: string,
  ): Promise<WeddingFeedback> {
    await this.records.require(principal, access, projectId);
    return toWeddingFeedback(await this.after.feedback(projectId));
  }

  /** Puts the address in, changes it, or takes it away. The family is told of the first one alone. */
  async setGallery(
    principal: Principal,
    access: Access,
    projectId: string,
    { gallery }: GalleryRequest,
  ): Promise<WeddingGallery> {
    await this.records.requireOpen(principal, access, projectId);
    const actorId = staffId(principal);
    const before = await this.prisma.$transaction((tx) =>
      this.replace(projectId, gallery, actorId, tx),
    );
    if (gallery && !before) await this.notices.galleryShared(projectId);
    return { gallery };
  }

  private async replace(
    projectId: string,
    gallery: GalleryLink | null,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<GalleryLink | null> {
    const { status } = await this.records.hold(projectId, tx);
    if (status !== "closure") throw errors.conflict("This wedding isn’t being closed yet");
    const before = await this.after.gallery(projectId, tx);
    if (isSame(before, gallery)) return before;
    if (gallery) await this.after.saveGallery(projectId, gallery, actorId, tx);
    else await this.after.dropGallery(projectId, actorId, tx);
    const action = before ? (gallery ? "update" : "delete") : "create";
    const about = { entityType: GALLERY, entityId: projectId, projectId };
    await this.audit.record({ action, ...about, before, after: gallery }, tx);
    return before;
  }
}
