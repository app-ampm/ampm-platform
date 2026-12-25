import { Injectable } from "@nestjs/common";
import type { GuestNeeds, GuestNeedsWords, HouseholdNotes } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;
type Where = { readonly projectId: string; readonly id: string; readonly deletedAt: null };

const live = (projectId: string, id: string): Where => ({ projectId, id, deletedAt: null });
const IN_ORDER = [
  { isGroupPrimary: "desc" },
  { createdAt: "asc" },
  { id: "asc" },
] as const satisfies Prisma.GuestOrderByWithRelationInput[];

/** The parts of a guest few people read. No other query of the API selects these columns. */
@Injectable()
export class GuestPrivateRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** What the people of a household need, those who told us of something; null when there is no such household. */
  async needs(projectId: string, householdId: string): Promise<GuestNeeds[] | null> {
    const row = await this.prisma.familyGroup.findFirst({
      where: live(projectId, householdId),
      select: {
        guests: {
          where: {
            deletedAt: null,
            OR: [{ allergiesText: { not: null } }, { accessibilityNeeds: { not: null } }],
          },
          orderBy: [...IN_ORDER],
          select: { id: true, allergiesText: true, accessibilityNeeds: true },
        },
      },
    });
    return row && row.guests.map(({ id: guestId, ...needs }) => ({ guestId, ...needs }));
  }

  needsOf(projectId: string, guestId: string, tx: Tx): Promise<GuestNeedsWords | null> {
    return tx.guest.findFirst({
      where: live(projectId, guestId),
      select: { allergiesText: true, accessibilityNeeds: true },
    });
  }

  /** The note on a household and those on its people; null when there is no such household. */
  async notes(projectId: string, householdId: string): Promise<HouseholdNotes | null> {
    const row = await this.prisma.familyGroup.findFirst({
      where: live(projectId, householdId),
      select: {
        internalNotes: true,
        guests: {
          where: { deletedAt: null, internalNotes: { not: null } },
          orderBy: [...IN_ORDER],
          select: { id: true, internalNotes: true },
        },
      },
    });
    if (!row) return null;
    const guests = row.guests.flatMap(({ id: guestId, internalNotes }) =>
      internalNotes === null ? [] : [{ guestId, internalNotes }],
    );
    return { internalNotes: row.internalNotes, guests };
  }

  householdNote(projectId: string, id: string, tx: Tx): Promise<Note | null> {
    return tx.familyGroup.findFirst({
      where: live(projectId, id),
      select: { internalNotes: true },
    });
  }

  guestNote(projectId: string, id: string, tx: Tx): Promise<Note | null> {
    return tx.guest.findFirst({ where: live(projectId, id), select: { internalNotes: true } });
  }

  async updateHousehold(id: string, data: Note, updatedBy: string, tx: Tx): Promise<void> {
    await tx.familyGroup.update({ where: { id }, data: { ...data, updatedBy } });
  }

  async updateGuest(
    id: string,
    data: Note | GuestNeedsWords,
    updatedBy: string | null,
    tx: Tx,
  ): Promise<void> {
    await tx.guest.update({ where: { id }, data: { ...data, updatedBy } });
  }
}

interface Note {
  readonly internalNotes: string | null;
}
