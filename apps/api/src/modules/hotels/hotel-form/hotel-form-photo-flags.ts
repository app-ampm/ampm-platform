import { Injectable } from "@nestjs/common";

import type { Prisma } from "../../../generated/prisma/client.js";
import { MediaAdoptionService } from "../../media/media-adoption.service.js";
import { HotelInfoRequestMergeRowsRepository } from "../hotel-info-request-merge-rows.repository.js";
import { HotelFormFilesRepository } from "./hotel-form-files.repository.js";

/**
 * What a withdrawn 7.5 does to photos a merge already filed on the hotel (plan §9.3 "Withdrawal"): each
 * adopted photo that no live Yes covers any more is flagged by the media module (its rights back to
 * `consent_required`, out of every client view at once), for staff to set back to internal or to show
 * again only with fresh consent. A photo another submitter's live Yes still covers stays as it is.
 */
@Injectable()
export class HotelFormPhotoFlags {
  constructor(
    private readonly files: HotelFormFilesRepository,
    private readonly rows: HotelInfoRequestMergeRowsRepository,
    private readonly media: MediaAdoptionService,
  ) {}

  /**
   * Flags the request's adopted photos no longer showable; answers how many were flagged. Runs inside the
   * withdrawal's transaction, after the consent is withdrawn.
   *
   * @example
   * const photosFlagged = await photoFlags.flagUnshowable(request.id, tx); // 1
   */
  async flagUnshowable(requestId: string, tx: Prisma.TransactionClient): Promise<number> {
    const adopted = await this.files.adoptedPhotos(requestId, tx);
    if (adopted.length === 0) return 0;
    const showable = new Set(await this.rows.showableHashes(requestId, tx));
    const unshowable = adopted.filter((file) => file.sha256 === null || !showable.has(file.sha256));
    return this.media.withdrawDisplay(
      unshowable.map((file) => file.mediaId),
      tx,
    );
  }
}
