import { Injectable } from "@nestjs/common";
import type { WeddingAccountSetup } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { WeddingLink } from "../../db/wedding-link.js";
import type { Prisma } from "../../generated/prisma/client.js";

/**
 * What a wedding needs of the hotels module (GP-27, D-304): the account's saved hotels that belong to no
 * wedding yet, linking them to a new one, and whether the hotel and destination it names exist. Reads and
 * one write on this module's own tables, so the projects module never touches them.
 */
@Injectable()
export class SavedHotelLinks {
  constructor(private readonly prisma: PrismaService) {}

  /** The account's live saved hotels that belong to no wedding, newest first. */
  async unlinked(accountId: string): Promise<WeddingAccountSetup["savedHotels"]> {
    const rows = await this.prisma.savedHotel.findMany({
      where: { accountId, projectId: null, deletedAt: null, hotel: { deletedAt: null } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        hotel: { select: { id: true, name: true, destination: { select: { name: true } } } },
      },
    });
    return rows.map(({ id, hotel }) => ({
      id,
      hotel: { id: hotel.id, name: hotel.name },
      destinationName: hotel.destination.name,
    }));
  }

  /**
   * Links the account's unlinked saved hotels to a wedding, only those in `ids` when given, and answers
   * the ids it linked: one missing from the answer was another account's, or already on a wedding.
   */
  async link(
    { accountId, projectId, ids, actorId }: WeddingLink,
    tx: Prisma.TransactionClient,
  ): Promise<string[]> {
    const rows = await tx.savedHotel.updateManyAndReturn({
      where: {
        accountId,
        projectId: null,
        deletedAt: null,
        ...(ids ? { id: { in: [...ids] } } : {}),
      },
      data: { projectId, updatedBy: actorId },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  async hotelExists(hotelId: string): Promise<boolean> {
    return (await this.prisma.hotel.count({ where: { id: hotelId, deletedAt: null } })) > 0;
  }

  async destinationExists(id: string): Promise<boolean> {
    return (await this.prisma.destination.count({ where: { id, deletedAt: null } })) > 0;
  }
}
