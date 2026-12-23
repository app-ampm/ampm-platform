import { Injectable } from "@nestjs/common";

import { OPEN_TASK } from "../../db/open-changes.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

const REVIEW_SELECT = {
  id: true,
  projectId: true,
  changeId: true,
  ownerUserId: true,
  owner: { select: { id: true, name: true } },
  createdBy: true,
  status: true,
  // Whether anything on its list is ticked.
  steps: { where: { deletedAt: null, doneAt: { not: null } }, take: 1, select: { id: true } },
} as const satisfies Prisma.TaskSelect;

export type ReviewRow = Prisma.TaskGetPayload<{ select: typeof REVIEW_SELECT }>;

/** One person's look at a large change of a wedding, as it is stored. */
export interface ReviewData {
  readonly projectId: string;
  readonly functionId: string | null;
  readonly changeId: string;
  readonly ownerUserId: string;
  readonly title: string;
  readonly description: string;
  readonly dueDate: Date;
  /** What they do for the wedding that the change touches. */
  readonly steps: readonly string[];
}

/** Queries on the tasks a large change of a wedding was given out as (`tasks.change_id`, D-327). */
@Injectable()
export class ReviewTasksRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** What the team has still to do for the wedding, or for one function of it, less such looks themselves. */
  openWork(
    projectId: string,
    functionId: string | null,
    tx: Prisma.TransactionClient,
  ): Promise<{ title: string; ownerUserId: string }[]> {
    return tx.task.findMany({
      where: {
        projectId,
        ...(functionId && { functionId }),
        changeId: null,
        status: { in: OPEN_TASK },
        deletedAt: null,
      },
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { id: "asc" }],
      select: { title: true, ownerUserId: true },
    });
  }

  /** Every look at these changes that still counts, held still when it is inside a change. */
  of(
    changeIds: readonly string[],
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<ReviewRow[]> {
    return tx.task.findMany({
      where: { changeId: { in: [...changeIds] }, status: { not: "cancelled" }, deletedAt: null },
      orderBy: [{ owner: { name: "asc" } }, { id: "asc" }],
      select: REVIEW_SELECT,
    });
  }

  /** Holds the looks at these changes until the transaction ends, so nobody starts one that is being called off. */
  async lock(changeIds: readonly string[], tx: Prisma.TransactionClient): Promise<void> {
    await tx.$queryRaw`
      SELECT id FROM tasks WHERE change_id = ANY(${[...changeIds]}::uuid[]) ORDER BY id FOR UPDATE`;
  }

  create({ steps, ...review }: ReviewData, tx: Prisma.TransactionClient): Promise<ReviewRow> {
    const titled = steps.map((title, index) => ({ title, sortOrder: index + 1 }));
    return tx.task.create({
      data: { ...review, priority: "high", steps: { create: titled } },
      select: REVIEW_SELECT,
    });
  }

  async cancel(ids: readonly string[], tx: Prisma.TransactionClient): Promise<void> {
    await tx.task.updateMany({
      where: { id: { in: [...ids] } },
      data: { status: "cancelled", closedAt: new Date() },
    });
  }
}
