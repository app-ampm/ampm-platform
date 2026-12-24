import { Injectable } from "@nestjs/common";
import { errors, type ApprovalDecision, type ApprovalStatus } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { ApprovalNotices } from "./approval-notices.js";
import { ApprovalRegistry } from "./approval-registry.js";
import { ApprovalsRepository, type ApprovalRow, type NewAnswer } from "./approvals.repository.js";

/** Why an approval that no longer waits takes no answer. */
export function notWaiting({
  status,
  supersededByApprovalId: replacement,
}: Pick<ApprovalRow, "status" | "supersededByApprovalId">) {
  if (status !== "superseded") return errors.conflict("This has been answered already");
  return errors.conflict(
    replacement === null
      ? "This is no longer waiting for an answer"
      : "There is a newer version of this. Answer that one instead",
  );
}

/** Where one more answer leaves an approval: a yes counts up, anything else settles it at once (AM-7). */
export function statusAfter(
  decision: ApprovalDecision,
  yesBefore: number,
  required: number,
): Extract<ApprovalStatus, ApprovalDecision | "submitted"> {
  if (decision !== "approved") return decision;
  return yesBefore + 1 >= required ? "approved" : "submitted";
}

/**
 * Takes one person's answer to an approval, from themselves or written down by AMPM (data-model §11, D-317).
 * Who may answer was settled by the caller. In one transaction: the approval is held, so two answers given at
 * once are counted in turn; the answer is kept; and the one that settles it settles its record too.
 */
@Injectable()
export class ApprovalAnswers {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvals: ApprovalsRepository,
    private readonly registry: ApprovalRegistry,
    private readonly notices: ApprovalNotices,
    private readonly audit: AuditService,
  ) {}

  async give(approval: ApprovalRow, answer: NewAnswer): Promise<void> {
    if (approval.status !== "submitted") throw notWaiting(approval);
    const subject = this.registry.of(approval.recordType);
    await subject.assertAnswerable(approval.recordId, answer.decision);
    const outcome = {
      recordId: approval.recordId,
      decision: answer.decision,
      comment: answer.comment,
      approverUserId: answer.approverUserId,
      recordedBy: answer.recordedOnBehalfBy,
      requestedByUserId: approval.requestedByUserId,
    };
    const status = await this.prisma.$transaction(async (tx) => {
      await subject.prepare?.(approval.recordId, tx);
      const reached = await this.keep(approval, answer, tx);
      if (reached !== "submitted") await subject.settle(outcome, tx);
      return reached;
    });
    if (answer.recordedOnBehalfBy !== null) {
      await this.notices.recordedFor(approval, answer.approverUserId);
    }
    if (status === "submitted") return;
    await this.notices.settledFor(approval, answer.approverUserId);
    await subject.announce(outcome);
  }

  /** Writes the answer down and says where it leaves the approval. */
  private async keep(
    { id, projectId, requiredDecisions }: ApprovalRow,
    answer: NewAnswer,
    tx: Prisma.TransactionClient,
  ): Promise<ReturnType<typeof statusAfter>> {
    const actorId = answer.recordedOnBehalfBy ?? answer.approverUserId;
    if (!(await this.approvals.hold(id, actorId, tx))) {
      throw errors.conflict("Someone answered this a moment ago. Look again");
    }
    const given = await this.approvals.answers(id, tx);
    if (given.some(({ approverUserId }) => approverUserId === answer.approverUserId)) {
      throw errors.conflict(
        answer.recordedOnBehalfBy === null
          ? "You have answered this already"
          : "They have answered this already",
      );
    }
    const decidedAt = new Date();
    await this.approvals.answer(id, answer, actorId, decidedAt, tx);
    const yes = given.filter(({ decision }) => decision === "approved").length;
    const status = statusAfter(answer.decision, yes, requiredDecisions);
    if (status !== "submitted") await this.approvals.settle(id, status, decidedAt, actorId, tx);
    await this.record(id, projectId, answer, status, tx);
    return status;
  }

  /** The audit names whose answer it was and who wrote it down; the words stay with the answer. */
  private async record(
    entityId: string,
    projectId: string,
    { comment, ...answer }: NewAnswer,
    status: ApprovalStatus,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await this.audit.record(
      {
        action: answer.decision === "approved" ? "approve" : "update",
        entityType: "approval",
        entityId,
        projectId,
        before: { status: "submitted" },
        after: { status, ...answer, hasComment: comment !== null },
        maskImages: false,
      },
      tx,
    );
  }
}
