import { Injectable } from "@nestjs/common";
import { errors, type CueMoveRequest, type WeddingRunOfShow } from "@ampm/core";
import { can, canTransition } from "@ampm/policy";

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

const CHANGED = "Somebody changed this meanwhile. Look at it again";

/** What a move writes: when it began and ended, as far as anybody said. */
function patchOf(row: CueRow, { status, skipReason }: CueMoveRequest, when: Date): CuePatch {
  const next = { status, skipReason: status === "skipped" ? skipReason : null };
  if (status === "in_progress") return { ...next, actualStart: when, actualEnd: null };
  if (status === "done") return { ...next, actualEnd: when };
  const isBack = status === "pending" || row.actualStart === null;
  return isBack ? { ...next, actualStart: null, actualEnd: null } : { ...next, actualEnd: when };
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
    request: CueMoveRequest,
  ): Promise<WeddingRunOfShow> {
    await this.records.requireOpen(principal, access, projectId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const row = await this.cues.find(projectId, cueId, tx);
      if (!row) throw errors.notFound();
      this.assertTheirs(principal, projectId, row);
      if (row.status === request.status) return;
      if (row.version !== request.version) throw errors.conflict(CHANGED);
      this.assertMoves(principal, projectId, { row, to: request.status });
      const when = whenItHappened(request.happenedAt, new Date());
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
    { row, to }: { readonly row: CueRow; readonly to: CueMoveRequest["status"] },
  ): void {
    const facts = { projectId, assigneeId: row.ownerUserId ?? undefined };
    if (canTransition(toPolicyPrincipal(principal), CUE, row.status, to, facts)) return;
    throw errors.forbidden("This isn't yours to change");
  }
}
