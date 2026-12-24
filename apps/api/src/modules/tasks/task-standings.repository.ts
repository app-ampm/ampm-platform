import { Injectable } from "@nestjs/common";
import { indiaDate } from "@ampm/core";

import { OPEN_TASK } from "../../db/open-changes.js";
import { PrismaService } from "../../db/prisma.service.js";

/** The task a wedding has due soonest. */
export interface NextTask {
  readonly projectId: string;
  readonly title: string;
  readonly dueDate: Date;
}

/** What the reports count of some weddings' tasks. The caller has shown that it reaches them. */
@Injectable()
export class TaskStandingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** How many tasks each wedding has finished. */
  async done(projectIds: readonly string[]): Promise<ReadonlyMap<string, number>> {
    const groups = await this.prisma.task.groupBy({
      by: ["projectId"],
      where: { projectId: { in: [...projectIds] }, status: "completed", deletedAt: null },
      _count: { _all: true },
    });
    return new Map(
      groups.flatMap(({ projectId, _count }) =>
        projectId === null ? [] : [[projectId, _count._all] as const],
      ),
    );
  }

  /** The open task each wedding has due soonest, today or later (Postgres DISTINCT ON through `distinct`). */
  async next(projectIds: readonly string[], now: Date): Promise<NextTask[]> {
    const rows = await this.prisma.task.findMany({
      where: {
        projectId: { in: [...projectIds] },
        status: { in: OPEN_TASK },
        dueDate: { gte: indiaDate(now) },
        deletedAt: null,
      },
      distinct: ["projectId"],
      orderBy: [
        { projectId: "asc" },
        { dueDate: "asc" },
        { dueTime: { sort: "asc", nulls: "last" } },
        { priority: "desc" },
        { id: "asc" },
      ],
      select: { projectId: true, title: true, dueDate: true },
    });
    return rows.flatMap(({ projectId, title, dueDate }) =>
      projectId === null || dueDate === null ? [] : [{ projectId, title, dueDate }],
    );
  }
}
