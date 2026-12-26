import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const CHECK = {
  id: true,
  title: true,
  isRequired: true,
  ownerUserId: true,
  ownerName: true,
  owner: { select: { name: true } },
  dueAt: true,
  minutesBefore: true,
  status: true,
  blockedReason: true,
  completer: { select: { name: true } },
  doneWithItemId: true,
  doneWith: { select: { description: true } },
  completedAt: true,
  version: true,
  exceptionStatus: true,
  exceptionReason: true,
  exceptionCover: true,
  exceptionUntil: true,
  exceptionAskedBy: true,
  asker: { select: { name: true } },
  exceptionAskedAt: true,
  exceptionAnswer: true,
  answerer: { select: { name: true } },
  exceptionAnsweredAt: true,
} as const satisfies Prisma.ChecklistItemSelect;

export type CheckRow = Prisma.ChecklistItemGetPayload<{ select: typeof CHECK }>;

/** One check with the function it is of. */
const CHECK_AT = {
  ...CHECK,
  createdAt: true,
  checklist: { select: { id: true, functionId: true } },
} as const satisfies Prisma.ChecklistItemSelect;

export type CheckAtRow = Prisma.ChecklistItemGetPayload<{ select: typeof CHECK_AT }>;

/** What of a check can be late, beside the function it is counted from. */
const OPEN = {
  title: true,
  dueAt: true,
  minutesBefore: true,
  checklist: {
    select: {
      projectId: true,
      weddingFunction: { select: { name: true, functionDate: true, startTime: true } },
    },
  },
} as const satisfies Prisma.ChecklistItemSelect;

export type OpenCheckRow = Prisma.ChecklistItemGetPayload<{ select: typeof OPEN }>;

/** What of a check a count of them asks. */
const STANDS = {
  status: true,
  exceptionStatus: true,
  exceptionUntil: true,
} as const satisfies Prisma.ChecklistItemSelect;

export type StandingCheckRow = Prisma.ChecklistItemGetPayload<{ select: typeof STANDS }>;

/** A check as it is written. */
export type CheckData = Pick<
  Prisma.ChecklistItemUncheckedCreateInput,
  "title" | "isRequired" | "ownerUserId" | "ownerName" | "dueAt" | "minutesBefore"
>;

/** Everything about leave to go live without it. */
export type ExceptionPatch = Pick<
  Prisma.ChecklistItemUncheckedUpdateInput,
  | "exceptionStatus"
  | "exceptionReason"
  | "exceptionCover"
  | "exceptionUntil"
  | "exceptionAskedBy"
  | "exceptionAskedAt"
  | "exceptionAnswer"
  | "exceptionAnsweredBy"
  | "exceptionAnsweredAt"
>;

export type CheckPatch = Partial<CheckData> &
  ExceptionPatch &
  Pick<
    Prisma.ChecklistItemUncheckedUpdateInput,
    "status" | "blockedReason" | "completedBy" | "completedAt" | "doneWithItemId" | "deletedAt"
  >;

const STANDING = { deletedAt: null } as const;

/** A function that stands and has not begun. */
const COMING = {
  ...STANDING,
  status: { not: "cancelled" },
  readinessStatus: { notIn: ["live", "completed"] },
} as const satisfies Prisma.WeddingFunctionWhereInput;

/** Queries on `checklists` and `checklist_items` of functions. The caller has shown that it reaches the wedding. */
@Injectable()
export class ChecksRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Each function's checks in their order, by the function; one that was given none is not there. */
  async byFunction(
    projectId: string,
    tx: Tx = this.prisma,
  ): Promise<ReadonlyMap<string, CheckRow[]>> {
    const lists = await tx.checklist.findMany({
      where: { projectId, entityType: "function", ...STANDING },
      select: {
        functionId: true,
        items: { where: STANDING, orderBy: [{ position: "asc" }, { id: "asc" }], select: CHECK },
      },
    });
    return new Map(
      lists.flatMap(({ functionId, items }) => (functionId ? [[functionId, items]] : [])),
    );
  }

  /** The required checks of every function of these weddings, to be counted. */
  required(
    projectIds: readonly string[],
  ): Promise<{ functionId: string | null; items: StandingCheckRow[] }[]> {
    return this.prisma.checklist.findMany({
      where: { projectId: { in: [...projectIds] }, entityType: "function", ...STANDING },
      select: {
        functionId: true,
        items: { where: { ...STANDING, isRequired: true }, select: STANDS },
      },
    });
  }

  /** One function's checks; null while it has none. */
  async ofFunction(functionId: string, tx: Tx): Promise<{ id: string; items: CheckRow[] } | null> {
    return tx.checklist.findFirst({
      where: { functionId, ...STANDING },
      select: {
        id: true,
        items: { where: STANDING, orderBy: [{ position: "asc" }, { id: "asc" }], select: CHECK },
      },
    });
  }

  /** What these are called; one that is gone isn't there. */
  titles(projectId: string, ids: readonly string[]): Promise<{ id: string; title: string }[]> {
    return this.prisma.checklistItem.findMany({
      where: { id: { in: [...ids] }, ...STANDING, checklist: { projectId } },
      select: { id: true, title: true },
    });
  }

  find(projectId: string, id: string, tx: Tx): Promise<CheckAtRow | null> {
    return tx.checklistItem.findFirst({
      where: { id, ...STANDING, checklist: { projectId, entityType: "function", ...STANDING } },
      select: CHECK_AT,
    });
  }

  /** Gives a function its checks, in the order they come. */
  async start(
    at: {
      readonly projectId: string;
      readonly functionId: string;
      readonly templateId: string | null;
    },
    checks: readonly CheckData[],
    createdBy: string,
    tx: Tx,
  ): Promise<string> {
    const items = { create: checks.map((check, position) => ({ ...check, position, createdBy })) };
    const { id } = await tx.checklist.create({
      data: { ...at, entityType: "function", createdBy, items },
      select: { id: true },
    });
    return id;
  }

  async add(checklistId: string, check: CheckData, createdBy: string, tx: Tx): Promise<string> {
    const last = await tx.checklistItem.aggregate({
      where: { checklistId },
      _max: { position: true },
    });
    const position = (last._max.position ?? -1) + 1;
    const data = { checklistId, ...check, position, createdBy };
    const { id } = await tx.checklistItem.create({ data, select: { id: true } });
    return id;
  }

  /** Changes a check and counts its version up; `updatedBy` is null for the System. The wedding is held, so nothing comes in between. */
  async update(id: string, patch: CheckPatch, updatedBy: string | null, tx: Tx): Promise<void> {
    const data = { ...patch, updatedBy, version: { increment: 1 } };
    await tx.checklistItem.update({ where: { id }, data });
  }

  /** Checks whose exception has run out by now, with their weddings; the longest over first. */
  async exceptionsOver(now: Date): Promise<{ checkId: string; projectId: string }[]> {
    const rows = await this.prisma.checklistItem.findMany({
      where: {
        ...STANDING,
        exceptionStatus: "allowed",
        exceptionUntil: { lte: now },
        // One that is going on or over needs none of its checks any more (D-419).
        checklist: { weddingFunction: COMING },
      },
      orderBy: { exceptionUntil: "asc" },
      select: { id: true, checklist: { select: { projectId: true } } },
    });
    return rows.map(({ id, checklist }) => ({ checkId: id, projectId: checklist.projectId }));
  }

  /** The functions still to come that have checks, of a wedding or one of them, after a large change (D-327). */
  async standing(
    projectId: string,
    functionId: string | null,
    tx: Tx,
  ): Promise<{ functionName: string; checks: number }[]> {
    const where = {
      projectId,
      ...(functionId ? { functionId } : {}),
      entityType: "function",
    } as const;
    const lists = await tx.checklist.findMany({
      where: { ...where, ...STANDING, weddingFunction: COMING },
      orderBy: { id: "asc" },
      select: {
        weddingFunction: { select: { name: true } },
        _count: { select: { items: { where: STANDING } } },
      },
    });
    return lists.flatMap(({ weddingFunction, _count: { items } }) =>
      weddingFunction && items > 0 ? [{ functionName: weddingFunction.name, checks: items }] : [],
    );
  }

  /**
   * The checks of these weddings that hold a function up which is still to come: neither done, nor left out, nor excepted
   * for now.
   */
  open(projectIds: readonly string[], now: Date): Promise<OpenCheckRow[]> {
    return this.prisma.checklistItem.findMany({
      where: {
        ...STANDING,
        status: { in: ["pending", "blocked"] },
        checklist: {
          projectId: { in: [...projectIds] },
          ...STANDING,
          weddingFunction: COMING,
        },
        OR: [
          { exceptionStatus: null },
          { exceptionStatus: { not: "allowed" } },
          { exceptionUntil: { lte: now } },
        ],
      },
      orderBy: { id: "asc" },
      select: OPEN,
    });
  }
}
