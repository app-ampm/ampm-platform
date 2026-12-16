import { Injectable } from "@nestjs/common";
import { errors, type MediaAssetView } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import {
  MediaAdoptionRepository,
  type MediaAdoption,
  type MediaSubject,
} from "./media-adoption.repository.js";
import type { MediaAssetRow } from "./media.repository.js";
import { toMediaAssetView } from "./media.view.js";

/** What the audit keeps of a photo's place and rights: never its storage keys. */
function placeImage(
  row: Pick<
    MediaAssetRow,
    | "ownerType"
    | "ownerId"
    | "visibility"
    | "rightsStatus"
    | "purpose"
    | "subjectType"
    | "subjectId"
  >,
) {
  return {
    ownerType: row.ownerType,
    ownerId: row.ownerId,
    visibility: row.visibility,
    rightsStatus: row.rightsStatus,
    purpose: row.purpose,
    subjectType: row.subjectType,
    subjectId: row.subjectId,
  };
}

/**
 * Hotel form photos onto their hotel (D-200; plan §4.6): a merge re-owns each adopted photo inside its
 * transaction, only while the request still holds it, with its purpose, room or venue and rights; staff
 * then set a hotel photo's purpose and row; a withdrawn 7.5 takes a shown photo's rights back. Both audited where they happen. Shown to clients only as
 * `licensed`, the GP-20 rule's publishable rights; otherwise internal and `consent_required`.
 */
@Injectable()
export class MediaAdoptionService {
  constructor(
    private readonly repo: MediaAdoptionRepository,
    private readonly audit: AuditService,
  ) {}

  /** Adopts one photo onto its hotel; false when the request no longer holds it. */
  async adopt(
    mediaId: string,
    move: { readonly requestId: string; readonly hotelId: string },
    adoption: MediaAdoption,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    const before = await this.repo.requestPhoto(mediaId, move.requestId, tx);
    if (before === null) return false;
    if (!(await this.repo.reassignToHotel(mediaId, move, adoption, actorId, tx))) return false;
    const after = { ...before, ...adoption, ownerType: "hotel" as const, ownerId: move.hotelId };
    await this.audit.record(
      {
        action: "update",
        entityType: "media_asset",
        entityId: mediaId,
        before: placeImage(before),
        after: placeImage(after),
        maskImages: false,
      },
      tx,
    );
    return true;
  }

  /**
   * Flags the hotel photos shown through a 7.5 the hotel has since withdrawn (plan §9.3): each still
   * `licensed` goes back to `consent_required`, which takes it out of every client view at once (GP-20's
   * publishable rights) and shows staff, on the photo's Rights, that it needs consent before it is shown
   * again. Its visibility stays for staff to set. Each change is audited; answers how many were flagged.
   *
   * @example
   * await media.withdrawDisplay(mediaIdsNoLongerShowable, tx); // 1
   */
  async withdrawDisplay(
    mediaIds: readonly string[],
    tx: Prisma.TransactionClient,
  ): Promise<number> {
    let flagged = 0;
    for (const mediaId of mediaIds) {
      const before = await this.repo.licensedHotelPhoto(mediaId, tx);
      if (before === null) continue;
      const after = await this.repo.requireConsent(mediaId, tx);
      // The hotel person acts here, so the audit keeps only ids and the changed field's name (D-189 §6).
      const changedFields = ["rightsStatus"];
      await this.audit.record(
        {
          action: "update",
          entityType: "media_asset",
          entityId: mediaId,
          before: placeImage(before),
          after: { ...placeImage(after), changedFields },
          maskImages: false,
        },
        tx,
      );
      flagged += 1;
    }
    return flagged;
  }

  /** Sets a hotel photo's purpose and row; 404 when the photo is not the hotel's. */
  async setSubject(
    hotelId: string,
    mediaId: string,
    subject: MediaSubject,
    actorId: string,
  ): Promise<MediaAssetView> {
    const current = await this.repo.hotelPhoto(mediaId, hotelId);
    if (current === null) throw errors.notFound();
    const row = await this.repo.transaction(async (tx) => {
      const updated = await this.repo.setSubject(mediaId, subject, actorId, tx);
      await this.audit.record(
        {
          action: "update",
          entityType: "media_asset",
          entityId: mediaId,
          before: placeImage(current),
          after: placeImage(updated),
          maskImages: false,
        },
        tx,
      );
      return updated;
    });
    return toMediaAssetView(row);
  }
}
