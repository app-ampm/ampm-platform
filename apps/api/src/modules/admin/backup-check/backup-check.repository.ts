import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import { BACKUP_CHECK_JOB_NAME, type Backup } from "./backup-check.rules.js";

/** A run on `job_runs`, and when it was done. */
export interface PastRun {
  readonly id: string;
  readonly at: Date;
}

/** The nightly backups as `job_runs` has them, and the check's own runs beside them (D-047, D-451). */
@Injectable()
export class BackupCheckRepository {
  constructor(private readonly prisma: PrismaService) {}

  async start(now: Date): Promise<string> {
    const { id } = await this.prisma.jobRun.create({
      data: {
        jobName: BACKUP_CHECK_JOB_NAME,
        idempotencyKey: `${BACKUP_CHECK_JOB_NAME}.${now.toISOString().slice(0, 13)}`,
        startedAt: now,
      },
      select: { id: true },
    });
    return id;
  }

  async succeed(id: string, late: readonly Backup[]): Promise<void> {
    const data = { detailJson: { late: [...late] }, finishedAt: new Date() };
    await this.prisma.jobRun.update({ where: { id }, data: { ...data, status: "succeeded" } });
  }

  async fail(id: string, error: string): Promise<void> {
    const data = { error: error.slice(0, 1024), finishedAt: new Date() };
    await this.prisma.jobRun.update({ where: { id }, data: { ...data, status: "failed" } });
  }

  /** The newest backup of a name that was made; one that failed, or never finished, is none. */
  async lastGood(jobName: string): Promise<PastRun | null> {
    const run = await this.prisma.jobRun.findFirst({
      where: { jobName, status: "succeeded" },
      orderBy: { createdAt: "desc" },
      select: { id: true, finishedAt: true, createdAt: true },
    });
    return run && { id: run.id, at: run.finishedAt ?? run.createdAt };
  }

  /** The check's first run of all: since when somebody waits for a backup on a server that has made none yet. */
  async firstLook(): Promise<PastRun | null> {
    const run = await this.prisma.jobRun.findFirst({
      where: { jobName: BACKUP_CHECK_JOB_NAME },
      orderBy: { createdAt: "asc" },
      select: { id: true, startedAt: true },
    });
    return run && { id: run.id, at: run.startedAt };
  }
}
