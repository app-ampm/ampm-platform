import { Injectable } from "@nestjs/common";
import { CLOSING_TITLES, closingKey, type ClosingKey } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const ITEM = {
  id: true,
  itemKey: true,
  status: true,
  completer: { select: { name: true } },
  completedAt: true,
  version: true,
  exceptionStatus: true,
  exceptionReason: true,
  exceptionCover: true,
  exceptionAskedBy: true,
  asker: { select: { name: true } },
  exceptionAskedAt: true,
  exceptionAnswer: true,
  answerer: { select: { name: true } },
  exceptionAnsweredAt: true,
  exceptionOpen: true,
} as const satisfies Prisma.ChecklistItemSelect;

export type ClosingItemRow = Prisma.ChecklistItemGetPayload<{ select: typeof ITEM }>;

export type ClosingItemPatch = Pick<
  Prisma.ChecklistItemUncheckedUpdateInput,
  | "status"
  | "completedBy"
  | "completedAt"
  | "exceptionStatus"
  | "exceptionReason"
  | "exceptionCover"
  | "exceptionAskedBy"
  | "exceptionAskedAt"
  | "exceptionAnswer"
  | "exceptionAnsweredBy"
  | "exceptionAnsweredAt"
  | "exceptionOpen"
>;

const STANDING = { deletedAt: null } as const;

const ITS_LIST = (projectId: string) =>
  ({ projectId, entityType: "project", ...STANDING }) as const satisfies Prisma.ChecklistWhereInput;

/**
 * Queries on the one list a wedding is closed by (`checklists` with entity_type project); those of its functions are the
 * readiness module's. The caller has shown that it reaches the wedding.
 */
@Injectable()
export class ClosingListRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The items by their key; none while nobody has touched the list yet. */
  async items(
    projectId: string,
    tx: Tx = this.prisma,
  ): Promise<ReadonlyMap<string, ClosingItemRow>> {
    const rows = await tx.checklistItem.findMany({
      where: { ...STANDING, checklist: ITS_LIST(projectId) },
      select: ITEM,
    });
    return new Map(rows.flatMap((row) => (row.itemKey === null ? [] : [[row.itemKey, row]])));
  }

  /** The same with all eight there: the first change makes the list. The wedding is held, so it is made once. */
  async itemsMade(
    projectId: string,
    createdBy: string,
    tx: Tx,
  ): Promise<ReadonlyMap<string, ClosingItemRow>> {
    const there = await this.items(projectId, tx);
    if (there.size > 0) return there;
    const create = closingKey.options.map((itemKey: ClosingKey, position) => ({
      ...{ itemKey, title: CLOSING_TITLES[itemKey], position, createdBy },
    }));
    await tx.checklist.create({
      data: { projectId, entityType: "project", createdBy, items: { create } },
      select: { id: true },
    });
    return this.items(projectId, tx);
  }

  /** Changes an item and counts its version up. */
  async update(id: string, patch: ClosingItemPatch, updatedBy: string, tx: Tx): Promise<void> {
    const data = { ...patch, updatedBy, version: { increment: 1 } };
    await tx.checklistItem.update({ where: { id }, data });
  }
}
