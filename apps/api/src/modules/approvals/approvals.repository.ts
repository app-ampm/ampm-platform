import { Injectable } from "@nestjs/common";
import type {
  ApprovalCounts,
  ApprovalDecision,
  ApprovalListQuery,
  ApprovalRecordType,
  ApprovalStatus,
} from "@ampm/core";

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

const DECIDED: ApprovalStatus[] = ["approved", "rejected", "revision_requested"];
const SETTLED: ApprovalStatus[] = [...DECIDED, "superseded"];

function filters({ state, projectId, recordType, recordId }: ApprovalListQuery) {
  const where: Prisma.ApprovalWhereInput = {};
  if (state === "waiting") where.status = "submitted";
  if (state === "decided") where.status = { in: DECIDED };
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

  /** Those of these approvals the scope reaches, in the order they are named. */
  async named(ids: readonly string[], scope: Prisma.ApprovalWhereInput): Promise<ApprovalRow[]> {
    if (ids.length === 0) return [];
    const rows = await this.prisma.approval.findMany({
      where: { AND: [READABLE, scope, { id: { in: [...ids] } }] },
      select: APPROVAL_SELECT,
    });
    return ids.flatMap((id) => rows.filter((row) => row.id === id));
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

  /** How many approvals in reach stand where; those a new version replaced are counted nowhere. */
  async counts(scope: Prisma.ApprovalWhereInput): Promise<ApprovalCounts> {
    const groups = await this.prisma.approval.groupBy({
      by: ["status"],
      where: { AND: [READABLE, scope] },
      _count: true,
    });
    const of = (status: ApprovalStatus) => groups.find((group) => group.status === status)?._count;
    return {
      waiting: of("submitted") ?? 0,
      approved: of("approved") ?? 0,
      changesAsked: of("revision_requested") ?? 0,
      declined: of("rejected") ?? 0,
    };
  }

  /** Each kind of record a wedding's family was asked about, with every status its approvals stand at. */
  asked(
    projectId: string,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<{ recordType: ApprovalRecordType; status: ApprovalStatus }[]> {
    return tx.approval.findMany({
      where: { AND: [READABLE, { projectId, status: { not: "superseded" } }] },
      distinct: ["recordType", "status"],
      select: { recordType: true, status: true },
    });
  }

  /**
   * Marks everything that waits on a wedding as reminded now, but what was asked or reminded since `today`
   * began, so a second press on the same day finds nothing. Answers what it marked, each with whoever has
   * answered it already.
   */
  async claimReminders(
    projectId: string,
    today: Date,
    { now, actorId }: { readonly now: Date; readonly actorId: string },
    tx: Prisma.TransactionClient,
  ): Promise<{ id: string; answered: string[] }[]> {
    const claimed = await tx.approval.updateManyAndReturn({
      where: {
        AND: [READABLE],
        projectId,
        status: "submitted",
        requestedAt: { lt: today },
        OR: [{ remindedAt: null }, { remindedAt: { lt: today } }],
      },
      data: { remindedAt: now, updatedBy: actorId },
      select: { id: true },
    });
    const rows = await tx.approval.findMany({
      where: { id: { in: claimed.map(({ id }) => id) } },
      select: {
        id: true,
        decisions: { where: { deletedAt: null }, select: { approverUserId: true } },
      },
    });
    return rows.map(({ id, decisions }) => ({
      id,
      answered: decisions.map(({ approverUserId }) => approverUserId),
    }));
  }

  /**
   * The approvals whose day to answer by is from `today` up to and including `last`, on a wedding that is
   * under way: those a family may be due a reminder of.
   */
  due(today: Date, last: Date): Promise<ApprovalRow[]> {
    return this.prisma.approval.findMany({
      where: {
        status: "submitted",
        deletedAt: null,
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

  /** Claims the one reminder of an approval as it was read, so a second run or worker never repeats it. */
  async claimReminder(
    { id, remindedAt }: Pick<ApprovalRow, "id" | "remindedAt">,
    now: Date,
  ): Promise<boolean> {
    const { count } = await this.prisma.approval.updateMany({
      where: { id, status: "submitted", remindedAt, deletedAt: null },
      data: { remindedAt: now },
    });
    return count === 1;
  }
}
