import { Injectable } from "@nestjs/common";
import {
  errors,
  roomCategoryCreateRequest,
  roomCategoryUpdateRequest,
  venueCreateRequest,
  venueUpdateRequest,
  type MergePhotoWrite,
  type MergeRowWrite,
} from "@ampm/core";
import type { z } from "zod";

import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { MediaAdoptionService } from "../media/media-adoption.service.js";
import {
  roomCreateData,
  roomPatchData,
  venueCreateData,
  venuePatchData,
} from "./hotel-child-write.js";
import { HotelInfoRequestMergeRowsRepository } from "./hotel-info-request-merge-rows.repository.js";
import type { MergeActor } from "./hotel-info-request-merge.hotel-write.js";
import { HotelSubresourcesRepository } from "./hotel-subresources.repository.js";

/** A room or venue staff changed since the review: the merge stops, and the reviewer decides again. */
export const ROW_MOVED = "A room or venue changed since the review: reload it and decide again";
/** A photo the request no longer holds. */
export const PHOTO_MOVED = "A photo was removed since the review: reload it and decide again";

/** A row's values as the staff route reads them, else a 400 naming each refused field. */
function parsed<T extends z.ZodType>(schema: T, write: MergeRowWrite): z.output<T> {
  const result = schema.safeParse(write.values);
  if (result.success) return result.data;
  throw errors.validation(
    result.error.issues.map((issue) => ({
      path: `${write.itemKey}.${issue.path.join(".")}`,
      message: issue.message,
    })),
  );
}

/** A number the row stored, or null. */
function storedNumber(write: MergeRowWrite, column: string): number | null {
  const value = write.before?.[column];
  return typeof value === "number" ? value : null;
}

const ENTITY = { room: "hotel_room_category", venue: "hotel_venue" } as const;

/**
 * Writes a merge's rooms, venues and photos (D-200; plan §4.6 Apply 4 and 5). A row is added through the
 * staff repository, or updated only while it is as the review saw it (else 409), with the units rule and a
 * venue's `is_indoor` as the staff routes apply them; each write is audited in the merge's transaction
 * with the fields named. An adopted photo moves onto the hotel with its purpose, row and rights, only
 * while the request still holds it.
 */
@Injectable()
export class MergeRowWriter {
  constructor(
    private readonly subresources: HotelSubresourcesRepository,
    private readonly rows: HotelInfoRequestMergeRowsRepository,
    private readonly media: MediaAdoptionService,
    private readonly audit: AuditService,
  ) {}

  /** Writes every row; each item's row id, for the photos filed under a row this merge adds. */
  async writeRows(
    hotelId: string,
    writes: readonly MergeRowWrite[],
    actor: MergeActor,
    tx: Prisma.TransactionClient,
  ): Promise<Map<string, string>> {
    const ids = new Map<string, string>();
    for (const write of writes) {
      const id =
        write.decision === "create"
          ? await this.create(hotelId, write, actor, tx)
          : await this.update(hotelId, write, actor, tx);
      await this.audit.record(
        {
          action: write.decision === "create" ? "create" : "update",
          entityType: ENTITY[write.kind],
          entityId: id,
          before: null,
          after: { changedFields: Object.keys(write.values), source: actor.reference },
          maskImages: false,
        },
        tx,
      );
      ids.set(write.itemKey, id);
    }
    return ids;
  }

  private async create(
    hotelId: string,
    write: MergeRowWrite,
    actor: MergeActor,
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    if (write.kind === "room") {
      const data = roomCreateData(parsed(roomCategoryCreateRequest, write));
      return (await this.subresources.createRoom(hotelId, data, actor.actorId, tx)).id;
    }
    const data = venueCreateData(parsed(venueCreateRequest, write));
    return (await this.subresources.createVenue(hotelId, data, actor.actorId, tx)).id;
  }

  private async update(
    hotelId: string,
    write: MergeRowWrite,
    actor: MergeActor,
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    if (write.rowId === null || write.updatedAt === null) throw errors.conflict(ROW_MOVED);
    const seen = { id: write.rowId, hotelId, updatedAt: new Date(write.updatedAt) };
    const written =
      write.kind === "room"
        ? await this.rows.updateRoomIf(
            seen,
            roomPatchData(parsed(roomCategoryUpdateRequest, write), {
              sizeSqft: storedNumber(write, "sizeSqft"),
            }),
            actor.actorId,
            tx,
          )
        : await this.rows.updateVenueIf(
            seen,
            venuePatchData(parsed(venueUpdateRequest, write), {
              areaSqft: storedNumber(write, "areaSqft"),
              prefunctionAreaSqft: storedNumber(write, "prefunctionAreaSqft"),
            }),
            actor.actorId,
            tx,
          );
    if (written !== 1) throw errors.conflict(ROW_MOVED);
    return write.rowId;
  }

  /** Moves each adopted photo onto the hotel; how many were shown to clients. */
  async adoptPhotos(
    hotelId: string,
    writes: readonly MergePhotoWrite[],
    rowIds: ReadonlyMap<string, string>,
    actor: MergeActor,
    tx: Prisma.TransactionClient,
  ): Promise<number> {
    let shown = 0;
    for (const write of writes.filter((entry) => entry.isAdopted)) {
      const subject = write.subject;
      const subjectId =
        subject === null ? null : (subject.rowId ?? rowIds.get(subject.rowKey ?? ""));
      if (subject !== null && subjectId === undefined) throw errors.conflict(ROW_MOVED);
      const adoption = {
        purpose: write.purpose,
        subjectType: subject?.type ?? null,
        subjectId: subjectId ?? null,
        visibility: write.showToClients ? ("client" as const) : ("internal" as const),
        rightsStatus: write.showToClients ? ("licensed" as const) : ("consent_required" as const),
        caption: write.caption,
      };
      const move = { requestId: actor.requestId, hotelId };
      if (!(await this.media.adopt(write.mediaId, move, adoption, actor.actorId, tx))) {
        throw errors.conflict(PHOTO_MOVED);
      }
      if (write.showToClients) shown += 1;
    }
    return shown;
  }
}
