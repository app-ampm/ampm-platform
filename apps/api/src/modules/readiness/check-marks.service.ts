import { Injectable } from "@nestjs/common";
import { errors, type CheckMarkRequest, type CheckStatus, type WeddingReadiness } from "@ampm/core";
import { canTransition, hasTransition } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { whenItHappened } from "../../common/when-it-happened.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { ChecksRepository, type CheckAtRow } from "./checks.repository.js";
import type { CheckAt } from "./checks.service.js";
import { FunctionStanding } from "./function-standing.service.js";
import { CHECK } from "./readiness-keys.js";
import { Readiness } from "./readiness.service.js";

const REQUIRED = "A required check can't be left out. Ask for an exception instead";
const CHANGED = "Somebody changed this check meanwhile. Look at it again";

/** The rules a move meets before it is written (permission-matrix §7, "Readiness check"). */
function assertMoves(
  principal: Principal,
  projectId: string,
  { status: from, isRequired }: CheckAtRow,
  to: CheckStatus,
): void {
  if (to === "not_applicable" && isRequired) throw errors.conflict(REQUIRED);
  if (!hasTransition(CHECK, from, to)) throw errors.conflict("Open this check again first");
  if (!canTransition(toPolicyPrincipal(principal), CHECK, from, to, { projectId })) {
    throw errors.forbidden("This isn't yours to change");
  }
}

/** Where a check stands (AC-13.3): done, stuck on something, or open again. Its function's standing follows from it. */
@Injectable()
export class CheckMarks {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly checks: ChecksRepository,
    private readonly standing: FunctionStanding,
    private readonly readiness: Readiness,
    private readonly audit: AuditService,
  ) {}

  async mark(
    principal: Principal,
    access: Access,
    at: CheckAt,
    request: CheckMarkRequest,
  ): Promise<WeddingReadiness> {
    await this.records.requireOpen(principal, access, at.projectId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(at.projectId, tx);
      const row = await this.checks.find(at.projectId, at.checkId, tx);
      if (!row) throw errors.notFound();
      const isSaidAlready =
        row.status === request.status && row.blockedReason === request.blockedReason;
      // Sent twice, or marked by two people at once: it stands as both of them have it.
      if (isSaidAlready) return;
      if (row.version !== request.version) throw errors.conflict(CHANGED);
      if (row.status !== request.status) {
        assertMoves(principal, at.projectId, row, request.status);
      }
      await this.write(principal, at, row, request, tx);
    });
    return this.readiness.read(principal, at.projectId);
  }

  private async write(
    principal: Principal,
    { projectId, checkId }: CheckAt,
    row: CheckAtRow,
    { status, blockedReason, happenedAt }: CheckMarkRequest,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const actorId = staffId(principal);
    const when = whenItHappened(happenedAt, new Date());
    const done =
      status === "done"
        ? { completedAt: when, completedBy: actorId }
        : { completedAt: null, completedBy: null };
    await this.checks.update(checkId, { status, blockedReason, ...done }, actorId, tx);
    const { functionId } = row.checklist;
    if (functionId) await this.standing.settle({ projectId, functionId }, tx);
    const images = {
      before: { status: row.status, blockedReason: row.blockedReason },
      after: { status, blockedReason, happenedAt: when.toISOString() },
    };
    const event = { action: "update", entityType: CHECK, entityId: checkId } as const;
    await this.audit.record({ ...event, projectId, ...images }, tx);
  }
}
