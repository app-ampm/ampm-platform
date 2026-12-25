import { Injectable } from "@nestjs/common";
import type { GuestRemindersRequest } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const CHOICE = {
  id: true,
  reminderInvitationId: true,
  reminderHindiInvitationId: true,
  reminderOthersRead: true,
} as const satisfies Prisma.WeddingGuestSettingsSelect;

const NONE: GuestRemindersRequest = {
  invitationId: null,
  hindiInvitationId: null,
  othersRead: null,
};

type Side = GuestRemindersRequest["othersRead"];

/** Which reminder goes out by itself for a wedding, on `wedding_guest_settings` (D-375). */
@Injectable()
export class GuestRemindersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find(projectId: string, tx: Tx = this.prisma): Promise<GuestRemindersRequest> {
    const row = await tx.weddingGuestSettings.findUnique({ where: { projectId }, select: CHOICE });
    if (!row) return NONE;
    return {
      invitationId: row.reminderInvitationId,
      hindiInvitationId: row.reminderHindiInvitationId,
      // A CHECK holds the column to these two.
      othersRead: row.reminderOthersRead as Side,
    };
  }

  /** Writes all of it, and answers the row's id. */
  async write(
    projectId: string,
    { invitationId, hindiInvitationId, othersRead }: GuestRemindersRequest,
    actorId: string,
    tx: Tx,
  ): Promise<string> {
    const data = {
      reminderInvitationId: invitationId,
      reminderHindiInvitationId: hindiInvitationId,
      reminderOthersRead: othersRead,
    };
    const { id } = await tx.weddingGuestSettings.upsert({
      where: { projectId },
      create: { ...data, projectId, createdBy: actorId },
      update: { ...data, updatedBy: actorId },
      select: { id: true },
    });
    return id;
  }

  /** The weddings that remind their guests, in hand and not a demo's. */
  async reminding(): Promise<string[]> {
    const rows = await this.prisma.weddingGuestSettings.findMany({
      where: {
        reminderInvitationId: { not: null },
        deletedAt: null,
        project: { deletedAt: null, isDemo: false, status: { notIn: ["closed", "on_hold"] } },
      },
      orderBy: { projectId: "asc" },
      select: { projectId: true },
    });
    return rows.map(({ projectId }) => projectId);
  }
}
