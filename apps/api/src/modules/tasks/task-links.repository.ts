import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { OPEN_TASK } from "../../db/open-changes.js";

const LINKED = {
  select: {
    id: true,
    title: true,
    status: true,
    dueDate: true,
    owner: { select: { id: true, name: true } },
  },
} as const satisfies Prisma.TaskDefaultArgs;

export type LinkedRow = Prisma.TaskGetPayload<typeof LINKED>;

/** What one task waits for, and what waits for it. */
export interface TaskLinks {
  readonly waitsFor: readonly LinkedRow[];
  readonly holdsUp: readonly LinkedRow[];
}

/** A task that waited for another, and who does it. */
export interface WaitingTask {
  readonly id: string;
  readonly projectId: string | null;
  readonly ownerUserId: string;
}

const LIVE = { deletedAt: null } as const;

/** Queries on `task_dependencies`: which task can't start until which. The caller has reached the task. */
@Injectable()
export class TaskLinksRepository {
  constructor(private readonly prisma: PrismaService) {}

  async of(taskId: string): Promise<TaskLinks> {
    const [before, after] = await Promise.all([
      this.prisma.taskDependency.findMany({
        where: { taskId, ...LIVE, dependsOn: LIVE },
        orderBy: { id: "asc" },
        select: { dependsOn: LINKED },
      }),
      this.prisma.taskDependency.findMany({
        where: { dependsOnTaskId: taskId, ...LIVE, task: LIVE },
        orderBy: { id: "asc" },
        select: { task: LINKED },
      }),
    ]);
    return {
      waitsFor: before.map(({ dependsOn }) => dependsOn),
      holdsUp: after.map(({ task }) => task),
    };
  }

  /** Every live "waits for" among a wedding's tasks, for a look around the circle. */
  async pairsOn(
    projectId: string,
    tx: Prisma.TransactionClient,
  ): Promise<{ taskId: string; dependsOnTaskId: string }[]> {
    return tx.taskDependency.findMany({
      where: { ...LIVE, task: { projectId } },
      select: { taskId: true, dependsOnTaskId: true },
    });
  }

  create(
    pair: { readonly taskId: string; readonly dependsOnTaskId: string },
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<{ id: string }> {
    return tx.taskDependency.create({
      data: { ...pair, createdBy: actorId },
      select: { id: true },
    });
  }

  /** Ends one "waits for"; the id it had, or null when there was none. */
  async end(
    pair: { readonly taskId: string; readonly dependsOnTaskId: string },
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<string | null> {
    const row = await tx.taskDependency.findFirst({
      where: { ...pair, ...LIVE },
      select: { id: true },
    });
    if (!row) return null;
    await tx.taskDependency.update({
      where: { id: row.id },
      data: { deletedAt: new Date(), updatedBy: actorId },
    });
    return row.id;
  }

  /** Ends every "waits for" a task has at either end, when it is taken off the list. */
  async endAll(taskId: string, actorId: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.taskDependency.updateMany({
      where: { ...LIVE, OR: [{ taskId }, { dependsOnTaskId: taskId }] },
      data: { deletedAt: new Date(), updatedBy: actorId },
    });
  }

  /** The tasks not started yet that waited for this one and now wait for nothing. */
  freedBy(taskId: string): Promise<WaitingTask[]> {
    return this.prisma.task.findMany({
      where: {
        ...LIVE,
        status: "not_started",
        waitsFor: {
          some: { dependsOnTaskId: taskId, ...LIVE },
          none: { ...LIVE, dependsOn: { ...LIVE, status: { in: OPEN_TASK } } },
        },
      },
      select: { id: true, projectId: true, ownerUserId: true },
    });
  }
}
