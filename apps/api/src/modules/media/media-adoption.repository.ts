import { Injectable } from "@nestjs/common";
import type {
  MediaPurpose,
  MediaRightsStatus,
  MediaSubjectType,
  MediaVisibility,
} from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { MEDIA_SELECT, type MediaAssetRow } from "./media.repository.js";

/** A photo's purpose and the room or venue it shows (D-200); no row for any other purpose. */
export interface MediaSubject {
  readonly purpose: MediaPurpose;
  readonly subjectType: MediaSubjectType | null;
  readonly subjectId: string | null;
}

/** What adopting a hotel form photo sets on it, beside its new owner. */
export interface MediaAdoption extends MediaSubject {
  readonly visibility: MediaVisibility;
  readonly rightsStatus: MediaRightsStatus;
  readonly caption: string | null;
}

/**
 * `media_assets` writes for photos a hotel sent through its information form (D-200; plan §4.6 Apply 5):
 * re-owning one onto its hotel inside a merge's transaction, only while the request still holds it,
 * setting a hotel photo's purpose and room or venue, and taking its rights back when the hotel withdraws
 * its 7.5. Module N's table, reached by Module C only through
 * MediaAdoptionService (architecture §5).
 */
@Injectable()
export class MediaAdoptionRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The live photo the request holds; null when it is gone or no longer the request's. */
  requestPhoto(id: string, requestId: string, tx: Prisma.TransactionClient) {
    return tx.mediaAsset.findFirst({
      where: { id, ownerType: "hotel_info_request", ownerId: requestId, deletedAt: null },
      select: MEDIA_SELECT,
    });
  }

  /** Moves a photo from its request to its hotel; false when the request no longer holds it. */
  async reassignToHotel(
    id: string,
    move: { readonly requestId: string; readonly hotelId: string },
    adoption: MediaAdoption,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    const { count } = await tx.mediaAsset.updateMany({
      where: { id, ownerType: "hotel_info_request", ownerId: move.requestId, deletedAt: null },
      data: { ownerType: "hotel", ownerId: move.hotelId, ...adoption, updatedBy: actorId },
    });
    return count === 1;
  }

  /** A live photo of the hotel; null when it is not the hotel's. */
  hotelPhoto(id: string, hotelId: string): Promise<MediaAssetRow | null> {
    return this.prisma.mediaAsset.findFirst({
      where: { id, ownerType: "hotel", ownerId: hotelId, deletedAt: null },
      select: MEDIA_SELECT,
    });
  }

  setSubject(
    id: string,
    subject: MediaSubject,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<MediaAssetRow> {
    return tx.mediaAsset.update({
      where: { id },
      data: { ...subject, updatedBy: actorId },
      select: MEDIA_SELECT,
    });
  }

  /** A live hotel photo shown through a hotel's 7.5 (`licensed`); null when it is not, or no longer. */
  licensedHotelPhoto(id: string, tx: Prisma.TransactionClient): Promise<MediaAssetRow | null> {
    return tx.mediaAsset.findFirst({
      where: { id, ownerType: "hotel", rightsStatus: "licensed", deletedAt: null },
      select: MEDIA_SELECT,
    });
  }

  /** Takes a photo's publishable rights back to `consent_required`; its visibility stays as staff set it. */
  requireConsent(id: string, tx: Prisma.TransactionClient): Promise<MediaAssetRow> {
    return tx.mediaAsset.update({
      where: { id },
      data: { rightsStatus: "consent_required" },
      select: MEDIA_SELECT,
    });
  }

  transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(work);
  }
}
