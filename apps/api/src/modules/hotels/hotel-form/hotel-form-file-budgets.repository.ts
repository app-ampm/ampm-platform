import { Injectable } from "@nestjs/common";
import type { HotelFormFileSlot } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";

/*
 * What a request's files use of their budgets (D-197 §2): live photos and documents, a slot's live files,
 * the bytes retained (removed and replaced files count, as their bytes are kept), the day's removals and
 * a person's bytes. A registered file counts while it holds its place. Read under the request's lock
 * when a register or a removal checks them, so two people cannot both take the last place.
 */

/** What a request's files use of their budgets now (registered files count while they hold their place). */
export interface FileUsage {
  readonly livePhotos: number;
  readonly liveDocuments: number;
  readonly retainedBytes: number;
  readonly removalsToday: number;
  /** When the oldest removal of the last day was made (it frees a removal a day later); null with none. */
  readonly oldestRemovalToday: Date | null;
  readonly personBytes: number;
}

const PHOTO_SLOTS: readonly HotelFormFileSlot[] = [
  "photo_property",
  "photo_room",
  "photo_venue",
  "photo_dining",
];

/** A file that counts while it holds its place: kept, or registered and not yet expired. */
const live = (now: Date): Prisma.HotelInfoRequestFileWhereInput => ({
  deletedAt: null,
  OR: [{ status: "stored" }, { status: "registered", registeredUntil: { gt: now } }],
});

const DAY_MS = 24 * 60 * 60_000;

@Injectable()
export class HotelFormFileBudgetsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** What the request's files use now, and what this person has sent. */
  async usage(
    requestId: string,
    personId: string,
    now: Date,
    tx: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<FileUsage> {
    const files = tx.hotelInfoRequestFile;
    const retained: Prisma.HotelInfoRequestFileWhereInput = {
      requestId,
      deletedAt: null,
      OR: [
        { status: { in: ["stored", "removed"] } },
        { status: "registered", registeredUntil: { gt: now } },
      ],
    };
    const removedToday: Prisma.HotelInfoRequestFileWhereInput = {
      requestId,
      status: "removed",
      removedAt: { gt: new Date(now.getTime() - DAY_MS) },
    };
    const [livePhotos, liveDocuments, retainedBytes, removals, personBytes] = await Promise.all([
      files.count({ where: { requestId, slot: { in: [...PHOTO_SLOTS] }, ...live(now) } }),
      files.count({ where: { requestId, slot: { notIn: [...PHOTO_SLOTS] }, ...live(now) } }),
      this.bytesOf(retained, tx),
      files.aggregate({ where: removedToday, _count: { _all: true }, _min: { removedAt: true } }),
      this.bytesOf({ ...retained, uploadedByPersonId: personId }, tx),
    ]);
    return {
      livePhotos,
      liveDocuments,
      retainedBytes,
      removalsToday: removals._count._all,
      oldestRemovalToday: removals._min.removedAt,
      personBytes,
    };
  }

  /** The live files of one slot (and row, for a row's photos), what the slot's count caps. */
  countInSlot(
    requestId: string,
    slot: HotelFormFileSlot,
    rowId: string | null,
    now: Date,
    tx: Prisma.TransactionClient,
  ): Promise<number> {
    return tx.hotelInfoRequestFile.count({ where: { requestId, slot, rowId, ...live(now) } });
  }

  private async bytesOf(
    where: Prisma.HotelInfoRequestFileWhereInput,
    tx: Prisma.TransactionClient | PrismaService,
  ): Promise<number> {
    // A kept file counts the bytes kept; one still registered counts what it declared.
    const [kept, registered] = await Promise.all([
      tx.hotelInfoRequestFile.aggregate({
        where: { AND: [where, { status: { in: ["stored", "removed"] } }] },
        _sum: { sizeBytes: true },
      }),
      tx.hotelInfoRequestFile.aggregate({
        where: { AND: [where, { status: "registered" }] },
        _sum: { declaredSizeBytes: true },
      }),
    ]);
    return (kept._sum.sizeBytes ?? 0) + (registered._sum.declaredSizeBytes ?? 0);
  }
}
