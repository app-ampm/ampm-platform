import { Injectable } from "@nestjs/common";
import {
  cueTimesAfter,
  errors,
  type CueMoveRequest,
  type CueStatus,
  type WeddingRunOfShow,
} from "@ampm/core";
import { can, canTransition } from "@ampm/policy";

import { assertAsSeen, ChangedMeanwhile, isFromList, type AsSeen } from "../../common/as-seen.js";
import type { Access } from "../../common/request-context.js";
import { whenItHappened } from "../../common/when-it-happened.js";
import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { CuesRepository, type CuePatch, type CueRow } from "./cues.repository.js";
import type { CueAt } from "./cues.service.js";
import { CUE, CUES, VENDOR_CUES } from "./run-of-show-keys.js";
import { RunOfShow } from "./run-of-show.service.js";

/** A move, from a page or from a phone's list. */
export type CueMove = AsSeen<CueMoveRequest, CueStatus>;

/** What a move writes: when it began and ended, as far as anybody said. */
function patchOf(row: CueRow, { status, skipReason }: CueMove, when: Date): CuePatch {
  const { startedAt, endedAt } = cueTimesAfter({ startedAt: row.actualStart }, status, when);
  const reason = status === "skipped" ? skipReason : null;
  return { status, skipReason: reason, actualStart: startedAt, actualEnd: endedAt };
}

/** Whether it is there already. Two who skip it, each with their own reason, have not said the same. */
function isThere(row: CueRow, request: CueMove): boolean {
  if (row.status !== request.status) return false;
  const { skipReason } = request;
  const isOther = request.status === "skipped" && skipReason !== row.skipReason;
  if (isFromList(request) && isOther) throw new ChangedMeanwhile(row.status);
  return true;
}

/**
 * Where a cue is on the night (§7, D-407): started, done or skipped, and any of them back. Whoever calls it says so, and
 * whoever may change it.
 */
@Injectable()
export class CueMoves {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly cues: CuesRepository,
    private readonly runOfShow: RunOfShow,
    private readonly audit: AuditService,
  ) {}

  async move(
    principal: Principal,
    access: Access,
    { projectId, cueId }: CueAt,
    request: CueMove,
  ): Promise<WeddingRunOfShow> {
    await this.records.requireOpen(principal, access, projectId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      await request.writeDown?.(tx);
      const row = await this.cues.find(projectId, cueId, tx);
      if (!row) throw errors.notFound();
      this.assertTheirs(principal, projectId, row);
      if (isThere(row, request)) return;
      assertAsSeen(row, request);
      this.assertMoves(principal, projectId, { row, to: request.status });
      const when = whenItHappened(request.happenedAt, new Date(), row.createdAt);
      await this.cues.update(cueId, patchOf(row, request, when), staffId(principal), tx);
      const event = { action: "update", entityType: CUE, entityId: cueId } as const;
      const { status, skipReason } = request;
      const after = { status, skipReason, happenedAt: when.toISOString() };
      await this.audit.record({ ...event, projectId, before: { status: row.status }, after }, tx);
    });
    return this.runOfShow.read(principal, projectId);
  }

  /** A cue neither theirs to call nor theirs to change; one a Vendor Coordinator does not see does not exist. */
  private assertTheirs(principal: Principal, projectId: string, row: CueRow): void {
    const holder = toPolicyPrincipal(principal);
    const fields = row.vendorAssignmentId ? VENDOR_CUES : undefined;
    if (row.ownerUserId === staffId(principal)) return;
    if (can(holder, `${CUES}.update`, { projectId, fields })) return;
    throw can(holder, `${CUES}.read`, { projectId, fields })
      ? errors.forbidden("This isn't yours to change")
      : errors.notFound();
  }

  private assertMoves(
    principal: Principal,
    projectId: string,
    { row, to }: { readonly row: CueRow; readonly to: CueStatus },
  ): void {
    const facts = { projectId, assigneeId: row.ownerUserId ?? undefined };
    if (canTransition(toPolicyPrincipal(principal), CUE, row.status, to, facts)) return;
    throw errors.forbidden("This isn't yours to change");
  }
}
