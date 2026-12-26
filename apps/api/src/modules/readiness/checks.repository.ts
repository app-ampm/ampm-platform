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
  completedAt: true,
  version: true,
} as const satisfies Prisma.ChecklistItemSelect;

export type CheckRow = Prisma.ChecklistItemGetPayload<{ select: typeof CHECK }>;

/** One check with the function it is of. */
const CHECK_AT = {
  ...CHECK,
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

/** A check as it is written. */
export type CheckData = Pick<
  Prisma.ChecklistItemUncheckedCreateInput,
  "title" | "isRequired" | "ownerUserId" | "ownerName" | "dueAt" | "minutesBefore"
>;

type CheckPatch = Partial<CheckData> &
  Pick<
    Prisma.ChecklistItemUncheckedUpdateInput,
    "status" | "blockedReason" | "completedBy" | "completedAt" | "deletedAt"
  >;

const STANDING = { deletedAt: null } as const;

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

  /** Changes a check and counts its version up; the wedding is held, so nothing comes in between. */
  async update(id: string, patch: CheckPatch, updatedBy: string, tx: Tx): Promise<void> {
    const data = { ...patch, updatedBy, version: { increment: 1 } };
    await tx.checklistItem.update({ where: { id }, data });
  }

  /** The checks of these weddings that are neither done nor left out, of functions still to come. */
  open(projectIds: readonly string[]): Promise<OpenCheckRow[]> {
    return this.prisma.checklistItem.findMany({
      where: {
        ...STANDING,
        status: { in: ["pending", "blocked"] },
        checklist: {
          projectId: { in: [...projectIds] },
          ...STANDING,
          weddingFunction: {
            ...STANDING,
            status: { not: "cancelled" },
            readinessStatus: { notIn: ["live", "completed"] },
          },
        },
      },
      orderBy: { id: "asc" },
      select: OPEN,
    });
  }
}
