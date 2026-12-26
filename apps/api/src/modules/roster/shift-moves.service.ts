import { Injectable } from "@nestjs/common";
import {
  dutyTimesAfter,
  errors,
  type ShiftMoveRequest,
  type ShiftStatus,
  type WeddingRoster,
} from "@ampm/core";
import { canTransition } from "@ampm/policy";

import { assertAsSeen, type AsSeen } from "../../common/as-seen.js";
import { whenItHappened } from "../../common/when-it-happened.js";
import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { SHIFT } from "./roster-keys.js";
import { Roster, writesRoster } from "./roster.service.js";
import { ShiftsRepository, type ShiftPatch, type ShiftRow } from "./shifts.repository.js";
import type { ShiftAt } from "./shifts.service.js";

/** A move, from a page or from a phone's list. */
export type ShiftMove = AsSeen<ShiftMoveRequest, ShiftStatus>;

/**
 * Where a shift is (§7, D-409): on duty, off duty and back, said by whoever is on it or whoever writes the roster, and
 * taken off or put back by the latter.
 */
@Injectable()
export class ShiftMoves {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly shifts: ShiftsRepository,
    private readonly roster: Roster,
    private readonly audit: AuditService,
  ) {}

  async move(
    principal: Principal,
    { projectId, shiftId }: ShiftAt,
    request: ShiftMove,
  ): Promise<WeddingRoster> {
    const { status } = request;
    // By their own right to the wedding, as they read it; that it is still open is asked while it is held.
    await this.records.readable(principal, projectId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      await request.writeDown?.(tx);
      const row = await this.shifts.find(projectId, shiftId, tx);
      // Somebody else's shift is not there for whoever reads only their own.
      if (!row || !(this.isTheirs(principal, row) || writesRoster(principal, projectId))) {
        throw errors.notFound();
      }
      if (row.status === status) return;
      assertAsSeen(row, request);
      const facts = { projectId, assigneeId: row.userId };
      if (!canTransition(toPolicyPrincipal(principal), SHIFT, row.status, status, facts)) {
        throw errors.forbidden("A shift doesn’t go from there to here");
      }
      const when = whenItHappened(request.happenedAt, new Date());
      const patch: ShiftPatch = { status, ...dutyTimesAfter(row, status, when) };
      await this.shifts.update(shiftId, patch, staffId(principal), tx);
      const event = { action: "update", entityType: SHIFT, entityId: shiftId } as const;
      const after = { status, happenedAt: when.toISOString() };
      await this.audit.record({ ...event, projectId, before: { status: row.status }, after }, tx);
    });
    return this.roster.read(principal, projectId);
  }

  private isTheirs(principal: Principal, { userId, toldAt, status }: ShiftRow): boolean {
    const knows = toldAt !== null || status !== "planned";
    return userId === staffId(principal) && knows && status !== "cancelled";
  }
}
