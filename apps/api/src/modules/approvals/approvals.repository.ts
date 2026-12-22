import { Injectable } from "@nestjs/common";
import type { ApprovalDecision, ApprovalListQuery, ApprovalStatus } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

const PERSON = { select: { id: true, name: true } } as const;

const APPROVAL_SELECT = {
  id: true,
  projectId: true,
  recordType: true,
  recordId: true,
  versionNumber: true,
  requestedAt: true,
  answerBy: true,
  remindedAt: true,
  requiredDecisions: true,
  status: true,
  decidedAt: true,
  supersededByApprovalId: true,
  requestedByUserId: true,
  requestedBy: PERSON,
  project: {
    select: {
      id: true,
      accountId: true,
      code: true,
      name: true,
      status: true,
      clientAccessUntil: true,
      archivedAt: true,
    },
  },
  decisions: {
    where: { deletedAt: null },
    orderBy: [{ decidedAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      decision: true,
      comment: true,
      decidedAt: true,
      evidenceDocumentId: true,
      approver: PERSON,
      recordedBy: PERSON,
    },
  },
} as const satisfies Prisma.ApprovalSelect;

export type ApprovalRow = Prisma.ApprovalGetPayload<{ select: typeof APPROVAL_SELECT }>;

/** An approval as it is asked for: it waits for its family from the start. */
export type NewApproval = Pick<
  Prisma.ApprovalUncheckedCreateInput,
  | "projectId"
  | "recordType"
  | "recordId"
  | "versionNumber"
  | "requestedByUserId"
  | "requestedAt"
  | "answerBy"
  | "requiredDecisions"
>;

/** One person's answer, as it is stored. */
export interface NewAnswer {
  readonly approverUserId: string;
  readonly decision: ApprovalDecision;
  readonly comment: string | null;
  readonly recordedOnBehalfBy: string | null;
  readonly evidenceDocumentId: string | null;
}

/** An approval that was ended, and the wedding it was on. */
export interface EndedApproval {
  readonly id: string;
  readonly projectId: string;
}

/** Only what a wedding's people may read: never a sample wedding's, nor one that was never sent. */
const READABLE = {
  deletedAt: null,
  status: { not: "draft" },
  project: { deletedAt: null, isDemo: false },
} as const satisfies Prisma.ApprovalWhereInput;

const SETTLED: ApprovalStatus[] = ["approved", "rejected", "revision_requested", "superseded"];

function filters({ state, projectId, recordType, recordId }: ApprovalListQuery) {
  const where: Prisma.ApprovalWhereInput = {};
  if (state === "waiting") where.status = "submitted";
  if (state === "settled") where.status = { in: SETTLED };
  if (projectId) where.projectId = projectId;
  if (recordType) where.recordType = recordType;
  if (recordId) where.recordId = recordId;
  return where;
}

/** The soonest day to answer first while they wait; the newest question first otherwise. */
function order({
  state,
}: ApprovalListQuery): Prisma.ApprovalFindManyArgs["orderBy"] & readonly unknown[] {
  return state === "waiting"
    ? [{ answerBy: "asc" }, { id: "asc" }]
    : [{ requestedAt: "desc" }, { id: "desc" }];
}

/**
 * Queries on `approvals` and `approval_decisions` (data-model §11). Every read takes the scope its service
 * worked out for the caller; every change of status is a compare-and-swap.
 */
@Injectable()
export class ApprovalsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    scope: Prisma.ApprovalWhereInput,
    query: ApprovalListQuery,
  ): Promise<{ rows: ApprovalRow[]; nextCursor: string | null }> {
    const { cursor, limit } = query;
    const rows = await this.prisma.approval.findMany({
      where: { AND: [READABLE, scope, filters(query)] },
      orderBy: order(query),
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: APPROVAL_SELECT,
    });
    const page = rows.slice(0, limit);
    return { rows: page, nextCursor: rows.length > limit ? (page.at(-1)?.id ?? null) : null };
  }

  /** One approval the caller's scope reaches; null is the 404 of one that is not there. */
  find(id: string, scope: Prisma.ApprovalWhereInput): Promise<ApprovalRow | null> {
    return this.prisma.approval.findFirst({
      where: { AND: [READABLE, scope, { id }] },
      select: APPROVAL_SELECT,
    });
  }

  create(
    data: NewApproval,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<{ id: string }> {
    return tx.approval.create({
      data: { ...data, status: "submitted", createdBy: actorId },
      select: { id: true },
    });
  }

  /**
   * Takes hold of a waiting approval until the transaction ends, so two answers given at once are counted
   * one after the other. False when it no longer waits.
   */
  async hold(id: string, actorId: string, tx: Prisma.TransactionClient): Promise<boolean> {
    const { count } = await tx.approval.updateMany({
      where: { id, status: "submitted", deletedAt: null },
      data: { updatedBy: actorId },
    });
    return count === 1;
  }

  /** Who has answered so far, and what. */
  answers(
    approvalId: string,
    tx: Prisma.TransactionClient,
  ): Promise<{ approverUserId: string; decision: ApprovalDecision }[]> {
    return tx.approvalDecision.findMany({
      where: { approvalId, deletedAt: null },
      select: { approverUserId: true, decision: true },
    });
  }

  async answer(
    approvalId: string,
    answer: NewAnswer,
    actorId: string,
    decidedAt: Date,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.approvalDecision.create({
      data: { approvalId, ...answer, decidedAt, createdBy: actorId },
    });
  }

  /** The held approval settles as the family answered it. */
  async settle(
    id: string,
    status: ApprovalDecision,
    decidedAt: Date,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.approval.update({ where: { id }, data: { status, decidedAt, updatedBy: actorId } });
  }

  /** Ends these approvals where they stand at one of `from`; the others are left as they are. */
  async supersede(
    ids: readonly string[],
    from: readonly ApprovalStatus[],
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<EndedApproval[]> {
    return tx.approval.updateManyAndReturn({
      where: { id: { in: [...ids] }, status: { in: [...from] }, deletedAt: null },
      data: { status: "superseded", updatedBy: actorId },
      select: { id: true, projectId: true },
    });
  }

  /** Points an approval that was ended at the one that took its place. */
  async replacedBy(
    id: string,
    replacementId: string,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.approval.updateMany({
      where: { id, status: "superseded" },
      data: { supersededByApprovalId: replacementId, updatedBy: actorId },
    });
  }

  /** Moves the day to answer by, and with it the reminder. False when it no longer waits. */
  async moveAnswerBy(
    id: string,
    answerBy: Date,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    const { count } = await tx.approval.updateMany({
      where: { id, status: "submitted", deletedAt: null },
      data: { answerBy, remindedAt: null, updatedBy: actorId },
    });
    return count === 1;
  }

  /**
   * The approvals to remind a family of: to answer by a day from `today` up to and including `last`, not
   * reminded yet, and on a wedding that is under way.
   */
  due(today: Date, last: Date): Promise<ApprovalRow[]> {
    return this.prisma.approval.findMany({
      where: {
        status: "submitted",
        deletedAt: null,
        remindedAt: null,
        answerBy: { gte: today, lte: last },
        project: {
          deletedAt: null,
          isDemo: false,
          archivedAt: null,
          status: { notIn: ["on_hold", "closed"] },
        },
      },
      orderBy: [{ answerBy: "asc" }, { id: "asc" }],
      select: APPROVAL_SELECT,
    });
  }

  /** Claims the one reminder of an approval, so a second run or worker never repeats it. */
  async claimReminder(id: string, now: Date): Promise<boolean> {
    const { count } = await this.prisma.approval.updateMany({
      where: { id, status: "submitted", remindedAt: null, deletedAt: null },
      data: { remindedAt: now },
    });
    return count === 1;
  }
}
