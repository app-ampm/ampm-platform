import { Injectable } from "@nestjs/common";
import {
  AppError,
  errors,
  type HotelRowKind,
  type HotelRowRetired,
  type MediaAssetView,
  type MediaSubjectUpdateRequest,
} from "@ampm/core";

import { AuditService } from "../../policy/audit.service.js";
import { MediaAdoptionService } from "../media/media-adoption.service.js";
import { HotelRowRetireRepository } from "./hotel-row-retire.repository.js";

const ENTITY = { room: "hotel_room_category", venue: "hotel_venue" } as const;
const NOT_FOUND = { room: "No such room category", venue: "No such venue" } as const;
const STILL_PRICED = "Live rate cards still price this row: retire or edit them first";
const GONE = "This row was removed meanwhile";

/**
 * Retiring a hotel's room or venue, and naming the row a hotel photo shows (D-200; plan §4.6 Rows). A row
 * is retired only while no live rate item on a live, not retired, rate card prices it (else 409 with the
 * count), soft-deleted and audited in one transaction; the staff DELETE route is unchanged. A photo's
 * row must be a live row of the photo's hotel, of the photo's purpose.
 */
@Injectable()
export class HotelRowRetireService {
  constructor(
    private readonly repo: HotelRowRetireRepository,
    private readonly media: MediaAdoptionService,
    private readonly audit: AuditService,
  ) {}

  async retire(
    kind: HotelRowKind,
    hotelId: string,
    rowId: string,
    actorId: string,
  ): Promise<HotelRowRetired> {
    const row = await this.repo.row(kind, hotelId, rowId);
    if (row === null) throw errors.notFound(NOT_FOUND[kind]);
    await this.repo.transaction(async (tx) => {
      const priced = await this.repo.liveRateItems(kind, rowId, tx);
      if (priced > 0) {
        throw new AppError("conflict", STILL_PRICED, [
          { path: "rateItems", message: `${priced} live rate items price it` },
        ]);
      }
      if ((await this.repo.retire(kind, { id: rowId, hotelId }, actorId, tx)) !== 1) {
        throw errors.conflict(GONE);
      }
      await this.audit.record(
        {
          action: "delete",
          entityType: ENTITY[kind],
          entityId: rowId,
          before: { name: row.name },
          after: { retired: true },
          maskImages: false,
        },
        tx,
      );
    });
    return { id: rowId, kind };
  }

  /** Sets a hotel photo's purpose and row; 404 for a photo or a row that is not the hotel's. */
  async setPhotoSubject(
    hotelId: string,
    mediaId: string,
    body: MediaSubjectUpdateRequest,
    actorId: string,
  ): Promise<MediaAssetView> {
    const subjectType = body.subjectType ?? null;
    const subjectId = body.subjectId ?? null;
    if (subjectType !== null && subjectId !== null) {
      const row = await this.repo.row(subjectType, hotelId, subjectId);
      if (row === null) throw errors.notFound(NOT_FOUND[subjectType]);
    }
    return this.media.setSubject(
      hotelId,
      mediaId,
      { purpose: body.purpose, subjectType, subjectId },
      actorId,
    );
  }
}
