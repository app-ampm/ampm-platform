import { Injectable } from "@nestjs/common";
import type { GuestCreateRequest } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { wholeHousehold, type Answers, type HouseholdRow } from "./guest-rows.js";

type Tx = Prisma.TransactionClient;

/** What the team writes of a household, as it is stored. */
export type HouseholdData = Pick<
  Prisma.FamilyGroupUncheckedCreateInput,
  | "name"
  | "side"
  | "tier"
  | "language"
  | "maxAdditionalGuests"
  | "invitedByContactId"
  | "whatsappOptInAt"
>;

/** A household as an edit would send it. */
const EDITED = {
  id: true,
  name: true,
  side: true,
  tier: true,
  language: true,
  maxAdditionalGuests: true,
  invitedByContactId: true,
  whatsappOptInAt: true,
} as const satisfies Prisma.FamilyGroupSelect;

type EditedHousehold = Prisma.FamilyGroupGetPayload<{ select: typeof EDITED }>;

/** Queries on `family_groups`. The caller has shown that it reaches the wedding they belong to. */
@Injectable()
export class HouseholdsRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(projectId: string, id: string, answers: Answers): Promise<HouseholdRow | null> {
    return this.prisma.familyGroup.findFirst({
      where: { id, projectId, deletedAt: null },
      select: wholeHousehold(answers),
    });
  }

  edited(projectId: string, id: string, tx: Tx): Promise<EditedHousehold | null> {
    return tx.familyGroup.findFirst({ where: { id, projectId, deletedAt: null }, select: EDITED });
  }

  /** The household with its people, the first of them its main contact; answers them in the order given. */
  async create(
    projectId: string,
    data: HouseholdData,
    guests: readonly GuestCreateRequest[],
    actorId: string,
    tx: Tx,
  ): Promise<{ readonly id: string; readonly guestIds: string[] }> {
    const by = { projectId, source: "ampm_entry", createdBy: actorId } as const;
    const { id } = await tx.familyGroup.create({ data: { ...data, ...by }, select: { id: true } });
    const now = Date.now();
    const rows = await tx.guest.createManyAndReturn({
      // A moment apart, so they are read back in the order they were typed.
      data: guests.map(({ functionIds: _askedTo, ...guest }, index) => ({
        ...guest,
        ...by,
        familyGroupId: id,
        isGroupPrimary: index === 0,
        createdAt: new Date(now + index),
      })),
      select: { id: true, createdAt: true },
    });
    rows.sort((one, other) => one.createdAt.getTime() - other.createdAt.getTime());
    return { id, guestIds: rows.map((row) => row.id) };
  }

  async update(id: string, patch: Partial<HouseholdData>, actorId: string, tx: Tx): Promise<void> {
    await tx.familyGroup.update({ where: { id }, data: { ...patch, updatedBy: actorId } });
  }

  /** Takes a household off the list with everyone in it, and stops its link; the rows stay. Answers who they were. */
  async remove(id: string, actorId: string, tx: Tx): Promise<string[]> {
    const deletedAt = new Date();
    const guests = await tx.guest.updateManyAndReturn({
      where: { familyGroupId: id, deletedAt: null },
      data: { status: "removed", deletedAt, updatedBy: actorId },
      select: { id: true },
    });
    await tx.familyGroup.update({ where: { id }, data: { deletedAt, updatedBy: actorId } });
    await tx.rsvpToken.updateMany({
      where: { familyGroupId: id, revokedAt: null, deletedAt: null },
      data: { revokedAt: deletedAt, revokedBy: actorId, updatedBy: actorId },
    });
    return guests.map((guest) => guest.id);
  }

  /** Those of the wedding's own client who may have put a household on the list, by name. */
  contacts(projectId: string): Promise<{ readonly id: string; readonly name: string }[]> {
    const ofTheClient: Prisma.AccountContactWhereInput = {
      deletedAt: null,
      account: { weddingProjects: { some: { id: projectId } } },
    };
    return this.prisma.accountContact.findMany({
      where: ofTheClient,
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: { id: true, name: true },
    });
  }
}
