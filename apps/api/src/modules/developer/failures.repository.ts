import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { JobFailures } from "./failures.view.js";

/** Reads what the jobs themselves wrote down of their runs (`job_runs`), for the list of what failed (D-452). */
@Injectable()
export class FailuresRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Each job that failed since then: its last failure, and how many there were. */
  async failedRuns(since: Date): Promise<JobFailures[]> {
    const failed = { status: "failed", startedAt: { gte: since } } as const;
    const groups = await this.prisma.jobRun.groupBy({
      by: ["jobName"],
      where: failed,
      _count: true,
    });
    return Promise.all(
      groups.map(async ({ jobName: name, _count: times }) => {
        // By its place and not by its time: the backup scripts' times are finer than a Date can hold.
        const last = await this.prisma.jobRun.findFirst({
          where: { ...failed, jobName: name },
          orderBy: [{ startedAt: "desc" }, { id: "desc" }],
          select: { startedAt: true, error: true },
        });
        return { name, times, at: last?.startedAt ?? since, error: last?.error ?? null };
      }),
    );
  }

  /** When each of these jobs last went well; one that never did, or keeps no record, is not there. */
  async lastWorked(names: readonly string[], since: Date): Promise<ReadonlyMap<string, Date>> {
    const groups = await this.prisma.jobRun.groupBy({
      by: ["jobName"],
      where: { jobName: { in: [...names] }, status: "succeeded", startedAt: { gte: since } },
      _max: { startedAt: true },
    });
    return new Map(
      groups.flatMap(({ jobName, _max }) => (_max.startedAt ? [[jobName, _max.startedAt]] : [])),
    );
  }
}
