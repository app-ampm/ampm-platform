import { Injectable } from "@nestjs/common";
import type { GuestCreateRequest } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

/** A guest as an edit would send them, and what an edit needs to know of them. */
const EDITED = {
  id: true,
  familyGroupId: true,
  isGroupPrimary: true,
  salutation: true,
  firstName: true,
  lastName: true,
  relationToCouple: true,
  ageBand: true,
  age: true,
  phone: true,
  whatsappNumber: true,
  email: true,
  city: true,
  country: true,
  dietaryPreference: true,
  specialRequests: true,
} as const satisfies Prisma.GuestSelect;

export type EditedGuest = Prisma.GuestGetPayload<{ select: typeof EDITED }>;

/** What the team writes of a guest, as it is stored. */
export type GuestData = Omit<EditedGuest, "id" | "familyGroupId" | "isGroupPrimary">;

/** Writes on `guests`, one person at a time. The wedding they belong to is held by the transaction. */
@Injectable()
export class HouseholdGuestsRepository {
  edited(projectId: string, id: string, tx: Tx): Promise<EditedGuest | null> {
    return tx.guest.findFirst({ where: { id, projectId, deletedAt: null }, select: EDITED });
  }

  count(familyGroupId: string, tx: Tx): Promise<number> {
    return tx.guest.count({ where: { familyGroupId, deletedAt: null } });
  }

  async add(
    projectId: string,
    familyGroupId: string,
    { functionIds: _askedTo, ...guest }: GuestCreateRequest,
    actorId: string,
    tx: Tx,
  ): Promise<string> {
    const { id } = await tx.guest.create({
      data: { ...guest, projectId, familyGroupId, source: "ampm_entry", createdBy: actorId },
      select: { id: true },
    });
    return id;
  }

  async update(id: string, patch: Partial<GuestData>, actorId: string, tx: Tx): Promise<void> {
    await tx.guest.update({ where: { id }, data: { ...patch, updatedBy: actorId } });
  }

  /** Makes one of a household its main contact in place of whoever was. */
  async makePrimary(
    { id, familyGroupId }: Pick<EditedGuest, "id" | "familyGroupId">,
    actorId: string,
    tx: Tx,
  ): Promise<void> {
    await tx.guest.updateMany({
      where: { familyGroupId, isGroupPrimary: true, deletedAt: null },
      data: { isGroupPrimary: false, updatedBy: actorId },
    });
    await tx.guest.update({
      where: { id },
      data: { isGroupPrimary: true, updatedBy: actorId },
    });
  }

  /** Takes one off the list; the row stays, and no list or count has it again. */
  async remove(id: string, actorId: string, tx: Tx): Promise<void> {
    await tx.guest.update({
      where: { id },
      data: { status: "removed", deletedAt: new Date(), updatedBy: actorId },
    });
  }
}
