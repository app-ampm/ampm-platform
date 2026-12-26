import { Injectable } from "@nestjs/common";
import { errors, type CheckMarkRequest, type CheckStatus, type WeddingReadiness } from "@ampm/core";
import { canTransition, hasTransition } from "@ampm/policy";

import { assertAsSeen, type AsSeen } from "../../common/as-seen.js";
import type { Access } from "../../common/request-context.js";
import { whenItHappened } from "../../common/when-it-happened.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { ChecksRepository, type CheckAtRow, type CheckPatch } from "./checks.repository.js";
import { NO_EXCEPTION } from "./checks.view.js";
import { CheckNotices } from "./check-notices.js";
import { CheckRecord, type CheckAt } from "./check-record.service.js";
import { CHECK } from "./readiness-keys.js";
import { Readiness } from "./readiness.service.js";

/** A mark, from a page or from a phone's list. */
export type CheckMark = AsSeen<CheckMarkRequest, CheckStatus>;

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

/** A mark as it is stored: who and when only on a done one, and no exception on one that holds nothing up any more. */
const toMark = ({ status, blockedReason }: CheckMark, actorId: string, when: Date): CheckPatch => ({
  status,
  blockedReason,
  doneWithItemId: null,
  ...(status === "done"
    ? { completedAt: when, completedBy: actorId }
    : { completedAt: null, completedBy: null }),
  ...(status === "done" || status === "not_applicable" ? NO_EXCEPTION : {}),
});

/** Where a check stands (AC-13.3): done, stuck on something, or open again. Its function's standing follows from it. */
@Injectable()
export class CheckMarks {
  constructor(
    private readonly records: WeddingRecords,
    private readonly checks: ChecksRepository,
    private readonly record: CheckRecord,
    private readonly readiness: Readiness,
    private readonly notices: CheckNotices,
  ) {}

  async mark(
    principal: Principal,
    access: Access,
    at: CheckAt,
    request: CheckMark,
  ): Promise<WeddingReadiness> {
    await this.records.requireOpen(principal, access, at.projectId);
    const actorId = staffId(principal);
    const { status, blockedReason } = request;
    const { row, isChanged } = await this.record.write(at, async (row, tx) => {
      await request.writeDown?.(tx);
      // Sent twice, or marked by two people at once: it stands as both of them have it.
      if (row.status === status && row.blockedReason === blockedReason) return null;
      assertAsSeen(row, request, CHANGED);
      if (row.status !== status) assertMoves(principal, at.projectId, row, status);
      const when = whenItHappened(request.happenedAt, new Date(), row.createdAt);
      await this.checks.update(at.checkId, toMark(request, actorId, when), actorId, tx);
      return {
        action: "update",
        before: { status: row.status, blockedReason: row.blockedReason },
        after: { status, blockedReason, happenedAt: when.toISOString() },
      };
    });
    if (isChanged && status === "blocked" && row.status !== "blocked") {
      await this.notices.stuck(at.projectId, actorId);
    }
    return this.readiness.read(principal, at.projectId);
  }
}
