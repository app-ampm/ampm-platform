import { Injectable } from "@nestjs/common";
import type { GuestSettings } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { isoDay, storedDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

/** Queries on `wedding_guest_settings`, one row for each wedding that has set anything. */
@Injectable()
export class GuestSettingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find(projectId: string, tx: Tx = this.prisma): Promise<GuestSettings | null> {
    const row = await tx.weddingGuestSettings.findUnique({
      where: { projectId },
      select: {
        replyBy: true,
        rsvpPhone: true,
        rsvpHours: true,
        asksTravel: true,
        asksRooms: true,
      },
    });
    return row && { ...row, replyBy: row.replyBy && isoDay(row.replyBy) };
  }

  /** Writes all of it, and answers the row's id. */
  async write(
    projectId: string,
    { replyBy, ...rest }: GuestSettings,
    actorId: string,
    tx: Tx,
  ): Promise<string> {
    const data = { ...rest, replyBy: replyBy === null ? null : storedDay(replyBy) };
    const { id } = await tx.weddingGuestSettings.upsert({
      where: { projectId },
      create: { ...data, projectId, createdBy: actorId },
      update: { ...data, updatedBy: actorId },
      select: { id: true },
    });
    return id;
  }
}
