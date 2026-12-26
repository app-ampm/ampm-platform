import { Injectable } from "@nestjs/common";
import {
  errors,
  type ExceptionAnswerRequest,
  type ExceptionAskRequest,
  type WeddingReadiness,
} from "@ampm/core";
import { canTransition } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { CheckNotices } from "./check-notices.js";
import { CheckRecord, type CheckAt } from "./check-record.service.js";
import { ChecksRepository, type CheckAtRow } from "./checks.repository.js";
import { NO_EXCEPTION } from "./checks.view.js";
import { EXCEPTION } from "./readiness-keys.js";
import { Readiness } from "./readiness.service.js";

type Standing = "none" | "asked" | "allowed" | "refused" | "ended";

const CHANGED = "Somebody changed this check meanwhile. Look at it again";
const PAST = "Choose a time that is still to come";

const standingOf = (row: CheckAtRow): Standing => row.exceptionStatus ?? "none";

/** The time an exception runs to: still ahead, or its field says so. */
function untilAhead(until: string, now: Date): Date {
  const at = new Date(until);
  if (at <= now) throw errors.validation([{ path: "until", message: PAST }]);
  return at;
}

/**
 * Leave to go live with a required check still open (AC-13.2, Q10, D-402). Whoever works on the checks asks, with why, what
 * covers for it and until when; a Super Admin answers with a reason, and may take it back. Until its time the check holds
 * nothing up; `EndedExceptions` opens it again after.
 */
@Injectable()
export class CheckExceptions {
  constructor(
    private readonly records: WeddingRecords,
    private readonly checks: ChecksRepository,
    private readonly record: CheckRecord,
    private readonly readiness: Readiness,
    private readonly notices: CheckNotices,
  ) {}

  async ask(
    principal: Principal,
    access: Access,
    at: CheckAt,
    { reason, cover, until, version }: ExceptionAskRequest,
  ): Promise<WeddingReadiness> {
    await this.records.requireOpen(principal, access, at.projectId);
    const actorId = staffId(principal);
    await this.record.write(at, async (row, tx) => {
      if (!row.isRequired) throw errors.conflict("This check isn’t required, so it needs no leave");
      if (row.status === "done") throw errors.conflict("This check is done, so it needs no leave");
      this.assertMoves(principal, at.projectId, row, "asked");
      if (row.version !== version) throw errors.conflict(CHANGED);
      const now = new Date();
      const asked = {
        exceptionReason: reason,
        exceptionCover: cover,
        exceptionUntil: untilAhead(until, now),
        exceptionAskedBy: actorId,
        exceptionAskedAt: now,
      };
      const patch = { ...NO_EXCEPTION, ...asked, exceptionStatus: "asked" } as const;
      await this.checks.update(at.checkId, patch, actorId, tx);
      const after = { exception: "asked", reason, cover, until };
      return { action: "update", before: { exception: standingOf(row) }, after };
    });
    await this.notices.asked(at.projectId, actorId);
    return this.readiness.read(principal, at.projectId);
  }

  async answer(
    principal: Principal,
    access: Access,
    at: CheckAt,
    { isAllowed, answer, until, version }: ExceptionAnswerRequest,
  ): Promise<WeddingReadiness> {
    await this.records.requireOpen(principal, access, at.projectId);
    const actorId = staffId(principal);
    const to = isAllowed ? "allowed" : "refused";
    const { row } = await this.record.write(at, async (row, tx) => {
      this.assertMoves(principal, at.projectId, row, to);
      if (row.version !== version) throw errors.conflict(CHANGED);
      const now = new Date();
      const asked = until ?? row.exceptionUntil?.toISOString() ?? "";
      const exceptionUntil = isAllowed ? untilAhead(asked, now) : row.exceptionUntil;
      const answered = {
        exceptionAnswer: answer,
        exceptionAnsweredBy: actorId,
        exceptionAnsweredAt: now,
      };
      const patch = { exceptionStatus: to, exceptionUntil, ...answered } as const;
      await this.checks.update(at.checkId, patch, actorId, tx);
      const after = { exception: to, answer, until: exceptionUntil?.toISOString() };
      return { action: "approve", before: { exception: "asked" }, after };
    });
    await this.notices.answered(at.projectId, row.exceptionAskedBy, actorId);
    return this.readiness.read(principal, at.projectId);
  }

  /** Takes back what was asked, or, for a Super Admin, what was allowed. */
  async takeBack(principal: Principal, access: Access, at: CheckAt): Promise<WeddingReadiness> {
    await this.records.requireOpen(principal, access, at.projectId);
    const actorId = staffId(principal);
    const { row } = await this.record.write(at, async (row, tx) => {
      const to = row.exceptionStatus === "allowed" ? "ended" : "none";
      this.assertMoves(principal, at.projectId, row, to);
      const patch = to === "ended" ? ({ exceptionStatus: "ended" } as const) : NO_EXCEPTION;
      await this.checks.update(at.checkId, patch, actorId, tx);
      const before = { exception: standingOf(row) };
      return { action: "update", before, after: { exception: to } };
    });
    if (row.exceptionStatus === "allowed") {
      await this.notices.ended(at.projectId, row.ownerUserId, actorId);
    }
    return this.readiness.read(principal, at.projectId);
  }

  private assertMoves(
    principal: Principal,
    projectId: string,
    row: CheckAtRow,
    to: Standing,
  ): void {
    const from = standingOf(row);
    const caller = toPolicyPrincipal(principal);
    if (canTransition(caller, EXCEPTION, from, to, { projectId })) return;
    if (from === "allowed" && to === "ended") throw errors.forbidden("Only a Super Admin can");
    const message =
      to === "asked" ? "Somebody asked for this already" : "Nobody is waiting on this";
    throw errors.conflict(message);
  }
}
