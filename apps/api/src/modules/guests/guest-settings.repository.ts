import { Injectable } from "@nestjs/common";
import type { GuestSettingsRequest } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { isoDay, storedDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

/** What one wedding has set; whether AMPM can keep identity documents at all is not a wedding's. */
export type StoredGuestSettings = GuestSettingsRequest;

/** Queries on `wedding_guest_settings`, one row for each wedding that has set anything. */
@Injectable()
export class GuestSettingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find(projectId: string, tx: Tx = this.prisma): Promise<StoredGuestSettings | null> {
    const row = await tx.weddingGuestSettings.findUnique({
      where: { projectId },
      select: {
        replyBy: true,
        rsvpPhone: true,
        rsvpHours: true,
        asksTravel: true,
        asksRooms: true,
        asksIdentity: true,
        shownToFamilyAt: true,
      },
    });
    if (!row) return null;
    const { replyBy, shownToFamilyAt, ...rest } = row;
    return {
      ...rest,
      replyBy: replyBy && isoDay(replyBy),
      isShownToFamily: shownToFamilyAt !== null,
    };
  }

  /** Whether the family reads who comes to its wedding. */
  async isShownToFamily(projectId: string): Promise<boolean> {
    return (await this.find(projectId))?.isShownToFamily ?? false;
  }

  /** Whether its guests are asked for an identity document (AC-10.9). */
  async asksIdentity(projectId: string): Promise<boolean> {
    return (await this.find(projectId))?.asksIdentity ?? false;
  }

  /** Writes all of it, and answers the row's id. What the family sees keeps the day it began. */
  async write(
    projectId: string,
    { replyBy, isShownToFamily, ...rest }: StoredGuestSettings,
    actorId: string,
    tx: Tx,
  ): Promise<string> {
    const stored = await tx.weddingGuestSettings.findUnique({
      where: { projectId },
      select: { shownToFamilyAt: true },
    });
    const shownToFamilyAt = isShownToFamily ? (stored?.shownToFamilyAt ?? new Date()) : null;
    const data = {
      ...rest,
      replyBy: replyBy === null ? null : storedDay(replyBy),
      shownToFamilyAt,
    };
    const { id } = await tx.weddingGuestSettings.upsert({
      where: { projectId },
      create: { ...data, projectId, createdBy: actorId },
      update: { ...data, updatedBy: actorId },
      select: { id: true },
    });
    return id;
  }
}
