import { Injectable } from "@nestjs/common";
import type { HotelStatus, MergeContact } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { Prisma } from "../../generated/prisma/client.js";

/*
 * The merge's own reads and writes (D-198; plan §4.6, §6.1): the review's stored state on the request,
 * the hotel's compared columns and live contacts as plain JSON, the channel confirmations, the change
 * log, a contact written only while it is as the review saw it, and the files' adoption. Everything a
 * merge writes takes the transaction it belongs to.
 */

type Client = Prisma.TransactionClient | PrismaService;

/** The hotel's columns a merge compares and writes (core HOTEL_MERGE_COLUMNS), and what it checks. */
const HOTEL_SELECT = {
  id: true,
  status: true,
  destinationId: true,
  name: true,
  parentGroup: true,
  starCategory: true,
  address: true,
  locality: true,
  city: true,
  state: true,
  postalCode: true,
  mapsUrl: true,
  website: true,
  descriptionClient: true,
  accessNotes: true,
  airportName: true,
  airportDistanceKm: true,
  airportDriveMinutes: true,
  railwayStationName: true,
  railwayDistanceKm: true,
  railwayDriveMinutes: true,
  cityCentreDistanceKm: true,
  cityCentreDriveMinutes: true,
  facilities: true,
  totalRooms: true,
  totalEventSpaceSqm: true,
  totalEventSpaceSqft: true,
  weddingBuyoutPolicy: true,
  minRoomsWithoutBuyout: true,
  minNights: true,
  parallelFunctions: true,
  bookingNotes: true,
  cuisines: true,
  isPureVegetarian: true,
  hasSeparateVegKitchen: true,
  servesAlcohol: true,
} as const satisfies Prisma.HotelSelect;

/** The hotel as a merge reads it: its status and destination, and its compared columns as plain JSON. */
export interface MergeHotelRow {
  readonly id: string;
  readonly status: HotelStatus;
  readonly destinationId: string;
  readonly fields: Readonly<Record<string, unknown>>;
}

/** The review's state on the request: its draft and version, and a merge's plan hash and summary. */
export interface MergeStateRow {
  readonly reviewVersion: number;
  readonly reviewDraft: Prisma.JsonValue;
  readonly mergePlanHash: string | null;
  readonly mergeSummary: Prisma.JsonValue;
}

/** One change-log row (plan §6.1). */
export type ChangeLogRow = Omit<Prisma.HotelInfoRequestChangeCreateManyInput, "id" | "appliedAt">;

/** A Prisma Decimal as a number; every other value as it is. */
function plain(value: unknown): unknown {
  return Prisma.Decimal.isDecimal(value) ? value.toNumber() : value;
}

@Injectable()
export class HotelInfoRequestMergeRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The review's state on a live request; null when there is none. */
  mergeState(requestId: string, client: Client = this.prisma): Promise<MergeStateRow | null> {
    return client.hotelInfoRequest.findFirst({
      where: { id: requestId, deletedAt: null },
      select: { reviewVersion: true, reviewDraft: true, mergePlanHash: true, mergeSummary: true },
    });
  }

  /** A live hotel's compared columns; null when there is none. */
  async hotel(hotelId: string, client: Client = this.prisma): Promise<MergeHotelRow | null> {
    const row = await client.hotel.findFirst({
      where: { id: hotelId, deletedAt: null },
      select: HOTEL_SELECT,
    });
    if (row === null) return null;
    const { id, status, destinationId, ...columns } = row;
    const fields = Object.fromEntries(
      Object.entries(columns).map(([key, value]) => [key, plain(value)]),
    );
    return { id, status, destinationId, fields };
  }

  /** A hotel's live contacts, oldest first, each with its `updated_at` to the millisecond. */
  async liveContacts(hotelId: string, client: Client = this.prisma): Promise<MergeContact[]> {
    const rows = await client.hotelContact.findMany({
      where: { hotelId, deletedAt: null },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        name: true,
        roleTitle: true,
        phone: true,
        email: true,
        isPrimary: true,
        updatedAt: true,
      },
    });
    return rows.map((row) => ({ ...row, updatedAt: row.updatedAt.toISOString() }));
  }

  /** The channel confirmations recorded for a revision. */
  confirmations(
    requestId: string,
    revision: number,
    client: Client = this.prisma,
  ): Promise<{ itemKey: string; valueHash: string }[]> {
    return client.hotelInfoRequestChannelConfirmation.findMany({
      where: { requestId, revision },
      select: { itemKey: true, valueHash: true },
    });
  }

  /** Whether a destination exists (a new hotel's must). */
  async destinationExists(destinationId: string): Promise<boolean> {
    const row = await this.prisma.destination.findFirst({
      where: { id: destinationId, deletedAt: null },
      select: { id: true },
    });
    return row !== null;
  }

  /** Whether a hotel, live or deleted, already has this web address. */
  async slugTaken(slug: string, client: Client = this.prisma): Promise<boolean> {
    const row = await client.hotel.findFirst({ where: { slug }, select: { id: true } });
    return row !== null;
  }

  /**
   * Stores the review draft over the version it was read at, while the request is in review: 1 when it
   * was written, 0 when the draft or the request had moved.
   */
  async saveDraft(
    requestId: string,
    baseVersion: number,
    draft: Prisma.InputJsonValue,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<number> {
    const { count } = await tx.hotelInfoRequest.updateMany({
      where: { id: requestId, deletedAt: null, status: "in_review", reviewVersion: baseVersion },
      data: { reviewDraft: draft, reviewVersion: { increment: 1 }, updatedBy: actorId },
    });
    return count;
  }

  /** Records a channel confirmation; a repeat of the same one is kept once. */
  async addConfirmation(
    row: Omit<Prisma.HotelInfoRequestChannelConfirmationCreateManyInput, "id" | "confirmedAt">,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.hotelInfoRequestChannelConfirmation.createMany({ data: [row], skipDuplicates: true });
  }

  /** Writes the change log. */
  async addChanges(rows: readonly ChangeLogRow[], tx: Prisma.TransactionClient): Promise<void> {
    if (rows.length === 0) return;
    await tx.hotelInfoRequestChange.createMany({ data: [...rows] });
  }

  /**
   * Updates a contact only while it is this hotel's, live, and as the review saw it (its `updated_at`
   * to the millisecond, plan §4.6 Apply 4): 1 when written, else 0.
   */
  async updateContactIf(
    seen: { readonly id: string; readonly hotelId: string; readonly updatedAt: Date },
    data: Prisma.HotelContactUncheckedUpdateManyInput,
    tx: Prisma.TransactionClient,
  ): Promise<number> {
    const { count } = await tx.hotelContact.updateMany({
      where: { id: seen.id, hotelId: seen.hotelId, deletedAt: null, updatedAt: seen.updatedAt },
      data,
    });
    return count;
  }

  /** Marks the request's files adopted or declined by the merge. */
  async markFiles(
    requestId: string,
    files: { readonly adopted: readonly string[]; readonly declined: readonly string[] },
    at: Date,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    if (files.adopted.length > 0) {
      await tx.hotelInfoRequestFile.updateMany({
        where: { requestId, id: { in: [...files.adopted] } },
        data: { adoptedAt: at },
      });
    }
    if (files.declined.length > 0) {
      await tx.hotelInfoRequestFile.updateMany({
        where: { requestId, id: { in: [...files.declined] } },
        data: { declinedAt: at },
      });
    }
  }
}
