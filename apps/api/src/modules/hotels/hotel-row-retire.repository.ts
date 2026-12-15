import { Injectable } from "@nestjs/common";
import type { HotelRowKind } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

/** A live row of a live hotel: its id and name. */
export interface HotelRowRef {
  readonly id: string;
  readonly name: string;
}

/*
 * Retiring a hotel's room or venue (D-200; plan §4.6 Rows): the live rate items on live rate cards that
 * still price it, and its soft delete only while it is live. Rate cards a team retired no longer count.
 */
@Injectable()
export class HotelRowRetireRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** A live room or venue of a live hotel; null when there is none. */
  row(kind: HotelRowKind, hotelId: string, rowId: string): Promise<HotelRowRef | null> {
    const where = { id: rowId, hotelId, deletedAt: null, hotel: { deletedAt: null } };
    const select = { id: true, name: true } as const;
    return kind === "room"
      ? this.prisma.hotelRoomCategory.findFirst({ where, select })
      : this.prisma.hotelVenue.findFirst({ where, select });
  }

  /** How many live rate items on live, not retired, rate cards price the row. */
  liveRateItems(kind: HotelRowKind, rowId: string, tx: Prisma.TransactionClient): Promise<number> {
    return tx.hotelRateItem.count({
      where: {
        ...(kind === "room" ? { roomCategoryId: rowId } : { venueId: rowId }),
        deletedAt: null,
        rateCard: { deletedAt: null, status: { not: "retired" } },
      },
    });
  }

  /** Soft-deletes the row while it is live: 1 when it was, else 0. */
  async retire(
    kind: HotelRowKind,
    row: { readonly id: string; readonly hotelId: string },
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<number> {
    const where = { id: row.id, hotelId: row.hotelId, deletedAt: null };
    const data = { deletedAt: new Date(), updatedBy: actorId };
    const { count } =
      kind === "room"
        ? await tx.hotelRoomCategory.updateMany({ where, data })
        : await tx.hotelVenue.updateMany({ where, data });
    return count;
  }

  transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(work);
  }
}
