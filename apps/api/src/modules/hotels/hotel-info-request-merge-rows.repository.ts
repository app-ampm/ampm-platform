import { Injectable } from "@nestjs/common";
import {
  hotelFormRevisionFiles,
  venueSettingOf,
  type MergeRow,
  type RoomCategoryUpdateRequest,
} from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { Prisma } from "../../generated/prisma/client.js";
import type { VenuePatchData } from "./hotel-child-write.js";
import { permitsDisplay, type DisplayConsent } from "./hotel-display-consent.js";
import { stringListInput } from "./hotel-string-lists.js";
import { venueLayoutsInput } from "./hotel-venue-layouts.js";

/*
 * The merge's reads and writes of rooms and venues (D-200; plan §4.6 Rows, Apply 4): a hotel's live rows
 * as plain JSON with their seen tokens, an update written only while the row is as the review saw it,
 * and the photos a hotel allowed clients to see (the SHA-256 of each photo in a submitted revision with a
 * Yes to 7.5). New rows are created through HotelSubresourcesRepository, as the staff routes do.
 */

type Client = Prisma.TransactionClient | PrismaService;

/** A row the merge updates: this hotel's, live, and as the review saw it. */
export interface SeenRow {
  readonly id: string;
  readonly hotelId: string;
  readonly updatedAt: Date;
}

const ROOM_COLUMNS = {
  id: true,
  name: true,
  roomCount: true,
  unitType: true,
  sizeSqm: true,
  sizeSqft: true,
  maxOccupancy: true,
  viewLabel: true,
  bedConfiguration: true,
  description: true,
  updatedAt: true,
} as const satisfies Prisma.HotelRoomCategorySelect;

const VENUE_COLUMNS = {
  id: true,
  name: true,
  venueType: true,
  setting: true,
  isIndoor: true,
  areaSqm: true,
  areaSqft: true,
  capacityBanquet: true,
  capacityReception: true,
  capacityTheatre: true,
  capacityNotes: true,
  otherLayouts: true,
  lengthM: true,
  widthM: true,
  ceilingHeightM: true,
  prefunctionAreaSqm: true,
  prefunctionAreaSqft: true,
  description: true,
  updatedAt: true,
} as const satisfies Prisma.HotelVenueSelect;

/** A Prisma Decimal as a number; every other value as it is. */
function plain(value: unknown): unknown {
  return Prisma.Decimal.isDecimal(value) ? value.toNumber() : value;
}

function mergeRowOf<T extends { id: string; name: string; updatedAt: Date }>(row: T): MergeRow {
  const fields = Object.fromEntries(
    Object.entries(row)
      .filter(([key]) => key !== "updatedAt" && key !== "isIndoor")
      .map(([key, value]) => [key, plain(value)]),
  );
  return { id: row.id, name: row.name, fields, updatedAt: row.updatedAt.toISOString() };
}

@Injectable()
export class HotelInfoRequestMergeRowsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** A hotel's live room categories, oldest first. */
  async liveRooms(hotelId: string, client: Client = this.prisma): Promise<MergeRow[]> {
    const rows = await client.hotelRoomCategory.findMany({
      where: { hotelId, deletedAt: null },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: ROOM_COLUMNS,
    });
    return rows.map(mergeRowOf);
  }

  /** A hotel's live venues, oldest first, each with its setting as the staff view reads it. */
  async liveVenues(hotelId: string, client: Client = this.prisma): Promise<MergeRow[]> {
    const rows = await client.hotelVenue.findMany({
      where: { hotelId, deletedAt: null },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: VENUE_COLUMNS,
    });
    return rows.map((row) => mergeRowOf({ ...row, setting: venueSettingOf(row) }));
  }

  /** Updates a room only while it is as the review saw it: 1 when written, else 0. */
  async updateRoomIf(
    seen: SeenRow,
    patch: RoomCategoryUpdateRequest,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<number> {
    const { count } = await tx.hotelRoomCategory.updateMany({
      where: { id: seen.id, hotelId: seen.hotelId, deletedAt: null, updatedAt: seen.updatedAt },
      data: { ...patch, facilities: stringListInput(patch.facilities), updatedBy: actorId },
    });
    return count;
  }

  /** Updates a venue only while it is as the review saw it: 1 when written, else 0. */
  async updateVenueIf(
    seen: SeenRow,
    patch: VenuePatchData,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<number> {
    const { count } = await tx.hotelVenue.updateMany({
      where: { id: seen.id, hotelId: seen.hotelId, deletedAt: null, updatedAt: seen.updatedAt },
      data: {
        ...patch,
        facilities: stringListInput(patch.facilities),
        otherLayouts: venueLayoutsInput(patch.otherLayouts),
        updatedBy: actorId,
      },
    });
    return count;
  }

  /**
   * The SHA-256 of every photo in a submitted revision of the request whose submitter said Yes to 7.5
   * on that revision and has not taken it back (their latest display authorisation bound to its hash).
   */
  async showableHashes(requestId: string, client: Client = this.prisma): Promise<string[]> {
    const revisions = await client.hotelInfoRequestRevision.findMany({
      where: { requestId, deletedAt: null },
      select: { answersHash: true, submittedByPersonId: true, files: true },
    });
    if (revisions.length === 0) return [];
    const consents = await client.hotelInfoRequestConsent.findMany({
      where: {
        kind: "display_authorisation",
        deletedAt: null,
        revisionHash: { in: revisions.map((revision) => revision.answersHash) },
        personId: { in: revisions.map((revision) => revision.submittedByPersonId) },
      },
      orderBy: [{ recordedAt: "desc" }, { id: "desc" }],
      select: { personId: true, revisionHash: true, granted: true, withdrawnAt: true },
    });
    const latest = new Map<string, DisplayConsent>();
    for (const consent of consents) {
      const key = `${consent.personId}:${consent.revisionHash ?? ""}`;
      if (!latest.has(key)) latest.set(key, consent);
    }
    return revisions.flatMap((revision) => {
      // A Yes taken back shows nothing (plan §9.3): the withdrawn row is kept, so read its withdrawal.
      if (!permitsDisplay(latest.get(`${revision.submittedByPersonId}:${revision.answersHash}`))) {
        return [];
      }
      const files = hotelFormRevisionFiles.safeParse(revision.files);
      return files.success ? files.data.map((file) => file.sha256) : [];
    });
  }
}
