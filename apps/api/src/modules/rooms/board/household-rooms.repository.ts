import { Injectable } from "@nestjs/common";
import type { GuestAgeBand, HouseholdStay, RoomNeed } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

/** Somebody who comes and has no room, with what their household said of where it stays. */
export interface RoomlessRow {
  readonly guestId: string;
  readonly firstName: string;
  readonly lastName: string | null;
  readonly ageBand: GuestAgeBand;
  readonly householdId: string;
  readonly householdName: string;
  readonly needsRoom: RoomNeed;
  readonly wishes: string | null;
}

/** Where the households of a wedding sleep: `household_stays`, and who of them has no room. */
@Injectable()
export class HouseholdRoomsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Everybody who said that they come to something and is in no room, the main contact of each household first. */
  roomless(projectId: string): Promise<RoomlessRow[]> {
    return this.prisma.$queryRaw<RoomlessRow[]>`
      SELECT g.id AS "guestId", g.first_name AS "firstName", g.last_name AS "lastName", g.age_band AS "ageBand",
        h.id AS "householdId", h.name AS "householdName",
        coalesce(s.needs_room, 'unknown') AS "needsRoom", s.wishes
      FROM guests g
      JOIN family_groups h ON h.id = g.family_group_id AND h.deleted_at IS NULL
      LEFT JOIN household_stays s ON s.family_group_id = h.id AND s.deleted_at IS NULL
      WHERE g.project_id = ${projectId}::uuid AND g.deleted_at IS NULL
        AND EXISTS (SELECT 1 FROM guest_function_attendance a
          JOIN functions f ON f.id = a.function_id AND f.deleted_at IS NULL AND f.status <> 'cancelled'
          WHERE a.guest_id = g.id AND a.is_invited AND a.status = 'attending' AND a.deleted_at IS NULL)
        AND NOT EXISTS (SELECT 1 FROM room_allocation_occupants o
          JOIN room_allocations r ON r.id = o.room_allocation_id AND r.deleted_at IS NULL AND r.status <> 'cancelled'
          WHERE o.guest_id = g.id AND o.deleted_at IS NULL)
      ORDER BY g.is_group_primary DESC, g.id`;
  }

  async isThere(projectId: string, householdId: string, tx: Tx = this.prisma): Promise<boolean> {
    const where = { id: householdId, projectId, deletedAt: null };
    return (await tx.familyGroup.count({ where })) > 0;
  }

  /** What a household said of where it stays; null when it said nothing. */
  stay(
    projectId: string,
    familyGroupId: string,
    tx: Tx = this.prisma,
  ): Promise<HouseholdStay | null> {
    return tx.householdStay.findFirst({
      where: { projectId, familyGroupId, deletedAt: null },
      select: { needsRoom: true, wishes: true },
    });
  }

  async setStay(
    projectId: string,
    familyGroupId: string,
    stay: HouseholdStay,
    actorId: string,
    tx: Tx,
  ): Promise<void> {
    await tx.householdStay.upsert({
      where: { familyGroupId_projectId: { familyGroupId, projectId } },
      create: { projectId, familyGroupId, ...stay, createdBy: actorId },
      update: { ...stay, updatedBy: actorId, deletedAt: null },
    });
  }
}
