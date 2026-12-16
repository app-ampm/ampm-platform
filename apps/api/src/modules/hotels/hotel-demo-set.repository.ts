import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

const DEMO_HOTEL_SELECT = {
  id: true,
  name: true,
  status: true,
  destinationId: true,
  destination: { select: { name: true } },
} as const satisfies Prisma.HotelSelect;

export type DemoHotelRow = Prisma.HotelGetPayload<{ select: typeof DEMO_HOTEL_SELECT }>;

/**
 * The demo set's queries (TW-21, D-207): the hotels flagged `demo_visible` that are not deleted, which is
 * what the repository scope shows a demo principal (data.md), and the lock every change of the set takes.
 */
@Injectable()
export class HotelDemoSetRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The demo set, by destination then name. */
  list(client: Prisma.TransactionClient = this.prisma): Promise<DemoHotelRow[]> {
    return client.hotel.findMany({
      where: { demoVisible: true, deletedAt: null },
      select: DEMO_HOTEL_SELECT,
      orderBy: [{ destination: { name: "asc" } }, { name: "asc" }],
    });
  }

  /** The hotels named that exist and are not deleted (an absent id is simply not returned). */
  findLive(hotelIds: readonly string[], tx: Prisma.TransactionClient): Promise<DemoHotelRow[]> {
    return tx.hotel.findMany({
      where: { id: { in: [...hotelIds] }, deletedAt: null },
      select: DEMO_HOTEL_SELECT,
    });
  }

  async setDemoVisible(
    hotelIds: readonly string[],
    demoVisible: boolean,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    if (hotelIds.length === 0) return;
    await tx.hotel.updateMany({
      where: { id: { in: [...hotelIds] } },
      data: { demoVisible, updatedBy: actorId },
    });
  }

  /**
   * Serialises changes of the demo set until the transaction ends, so two writers each within the limits
   * cannot together break them.
   */
  async lock(tx: Prisma.TransactionClient): Promise<void> {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('ampm.hotels.demo_set'))::text AS locked`;
  }
}
