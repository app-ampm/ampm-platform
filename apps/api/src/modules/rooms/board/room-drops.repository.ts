import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";

export interface DroppedOccupant {
  readonly id: string;
  readonly projectId: string;
}

/**
 * Somebody (`g`) who is off the guest list, or who said no to all they are asked to. One who has something left to
 * answer, or was asked to nothing yet, may still come.
 */
const NO_LONGER_COMES = Prisma.sql`(g.deleted_at IS NOT NULL OR (
  EXISTS (SELECT 1 FROM guest_function_attendance a
    JOIN functions f ON f.id = a.function_id AND f.deleted_at IS NULL AND f.status <> 'cancelled'
    WHERE a.guest_id = g.id AND a.is_invited AND a.deleted_at IS NULL)
  AND NOT EXISTS (SELECT 1 FROM guest_function_attendance a
    JOIN functions f ON f.id = a.function_id AND f.deleted_at IS NULL AND f.status <> 'cancelled'
    WHERE a.guest_id = g.id AND a.is_invited AND a.deleted_at IS NULL AND a.status <> 'not_attending')))`;

/** Who has a room and no longer comes, as far as telling the hospitality team once goes (AC-11.2). */
@Injectable()
export class RoomDropsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Those nobody was told of, in rooms that are still to be slept in, on weddings under way. */
  untold(today: Date): Promise<DroppedOccupant[]> {
    return this.prisma.$queryRaw<DroppedOccupant[]>`
      SELECT o.id, o.project_id AS "projectId"
      FROM room_allocation_occupants o
      JOIN room_allocations r ON r.id = o.room_allocation_id AND r.deleted_at IS NULL
        AND r.status IN ('requested', 'proposed', 'confirmed') AND r.check_out_date > ${today}::date
      JOIN wedding_projects p ON p.id = o.project_id AND p.deleted_at IS NULL
        AND p.status NOT IN ('on_hold', 'closed')
      JOIN guests g ON g.id = o.guest_id
      WHERE o.dropped_told_at IS NULL AND o.deleted_at IS NULL AND ${NO_LONGER_COMES}
      ORDER BY o.project_id, o.id`;
  }

  /** Marks them as told of. False when another run did first. */
  async claim(ids: readonly string[], now: Date): Promise<boolean> {
    const { count } = await this.prisma.roomAllocationOccupant.updateMany({
      where: { id: { in: [...ids] }, droppedToldAt: null },
      data: { droppedToldAt: now },
    });
    return count > 0;
  }

  /** Forgets that it was told of whoever comes after all, so that it is told again if they change their mind twice. */
  async forgetReturned(): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE room_allocation_occupants o SET dropped_told_at = NULL, updated_at = now()
      FROM guests g
      WHERE g.id = o.guest_id AND o.dropped_told_at IS NOT NULL AND NOT ${NO_LONGER_COMES}`;
  }
}
