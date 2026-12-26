import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { NO_LONGER_COMES } from "../../guests/who-comes.js";
import type { Untold } from "../../projects/tell-by-wedding.js";

/** The passenger `p` of the ride `t`, with who they are (`g`) and the journey they are on that way as it now stands (`j`). */
const RIDERS = Prisma.sql`transfer_passengers p
  JOIN transfers t ON t.id = p.transfer_id AND t.deleted_at IS NULL
  JOIN guests g ON g.id = p.guest_id
  LEFT JOIN LATERAL (
    SELECT s.arrived_at, s.travel_time + make_interval(mins => coalesce(s.late_minutes, 0)) AS travel_time,
      CASE WHEN s.travel_time IS NULL THEN s.travel_date
        ELSE (s.travel_date + s.travel_time + make_interval(mins => coalesce(s.late_minutes, 0)))::date END AS travel_date
    FROM travel_segment_guests x
    JOIN travel_segments s ON s.id = x.travel_segment_id AND s.deleted_at IS NULL
      AND s.status = 'planned' AND s.direction = t.direction
    WHERE x.guest_id = p.guest_id AND x.deleted_at IS NULL LIMIT 1
  ) j ON true`;

/**
 * That their car has to be looked at again: they no longer come, or their journey is not the one it was planned for, also
 * because it is late. Nothing is left to look at for somebody who is here.
 */
const NEEDS_LOOK = Prisma.sql`(j.arrived_at IS NULL AND (${NO_LONGER_COMES}
  OR j.travel_date IS DISTINCT FROM p.planned_date OR j.travel_time IS DISTINCT FROM p.planned_time))`;

/** Who has a seat that has to be looked at again, as far as telling the hospitality team once goes (AC-11.3). */
@Injectable()
export class RideChangesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Those nobody was told of, on rides that are still to come, on weddings under way. */
  untold(today: Date): Promise<Untold[]> {
    return this.prisma.$queryRaw<Untold[]>`
      SELECT p.id, p.project_id AS "projectId"
      FROM ${RIDERS}
      JOIN wedding_projects w ON w.id = p.project_id AND w.deleted_at IS NULL
        AND w.status NOT IN ('on_hold', 'closed')
      WHERE p.change_told_at IS NULL AND p.deleted_at IS NULL
        AND t.transfer_date >= ${today}::date AND ${NEEDS_LOOK}
      ORDER BY p.project_id, p.id`;
  }

  /** Marks them as told of. False when another run did first. */
  async claim(ids: readonly string[], now: Date): Promise<boolean> {
    const { count } = await this.prisma.transferPassenger.updateMany({
      where: { id: { in: [...ids] }, changeToldAt: null },
      data: { changeToldAt: now },
    });
    return count > 0;
  }

  /** Forgets that it was told of whoever is as they should be again, so that the next change is told of. */
  async forgetSettled(): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE transfer_passengers SET change_told_at = NULL, updated_at = now()
      WHERE id IN (SELECT p.id FROM ${RIDERS} WHERE p.change_told_at IS NOT NULL AND NOT ${NEEDS_LOOK})`;
  }
}
