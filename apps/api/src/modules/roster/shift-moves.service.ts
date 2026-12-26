import { Injectable } from "@nestjs/common";
import { errors, type ShiftMoveRequest, type WeddingRoster } from "@ampm/core";
import { canTransition } from "@ampm/policy";

import { whenItHappened } from "../../common/when-it-happened.js";
import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { SHIFT } from "./roster-keys.js";
import { Roster, writesRoster } from "./roster.service.js";
import { ShiftsRepository, type ShiftPatch, type ShiftRow } from "./shifts.repository.js";
import type { ShiftAt } from "./shifts.service.js";

const CHANGED = "Somebody changed this meanwhile. Look at it again";

/** What a move writes: when they came and when they went. Pressed by mistake, both go again. */
function patchOf(row: ShiftRow, status: ShiftRow["status"], when: Date): ShiftPatch {
  if (status === "off_duty") return { status, offDutyAt: when };
  if (status !== "on_duty") return { status, onDutyAt: null, offDutyAt: null };
  return { status, onDutyAt: row.onDutyAt ?? when, offDutyAt: null };
}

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
    { status, version, happenedAt }: ShiftMoveRequest,
  ): Promise<WeddingRoster> {
    // By their own right to the wedding, as they read it; that it is still open is asked while it is held.
    await this.records.readable(principal, projectId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const row = await this.shifts.find(projectId, shiftId, tx);
      // Somebody else's shift is not there for whoever reads only their own.
      if (!row || !(this.isTheirs(principal, row) || writesRoster(principal, projectId))) {
        throw errors.notFound();
      }
      if (row.status === status) return;
      if (row.version !== version) throw errors.conflict(CHANGED);
      const facts = { projectId, assigneeId: row.userId };
      if (!canTransition(toPolicyPrincipal(principal), SHIFT, row.status, status, facts)) {
        throw errors.forbidden("A shift doesn’t go from there to here");
      }
      const when = whenItHappened(happenedAt, new Date());
      await this.shifts.update(shiftId, patchOf(row, status, when), staffId(principal), tx);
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
