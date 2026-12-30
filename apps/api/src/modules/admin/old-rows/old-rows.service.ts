import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { z } from "zod";

import { AppLogger } from "../../../common/logger.service.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { ENV, type Env } from "../../../env.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import { recordedRun } from "../../../jobs/recorded-run.js";
import { OldRowsRepository } from "./old-rows.repository.js";

/** Removes what AMPM's own machinery wrote down long ago; see OldRowsService. */
export const oldRowsJob = defineJob("system.old_rows", z.object({}));

/** Every night at 02:45 UTC, after the new partitions and before the demo is put back. */
export const OLD_ROWS_CRON = "45 2 * * *";

/** Three times what the list of failures looks back (D-452), and longer than any provider sends an event again. */
export const ROWS_KEPT_DAYS = 90;

/** How many rows of each table a run removed, recorded on its `job_runs` row. */
export interface OldRowsRemoved extends Record<string, number> {
  readonly jobRuns: number;
  readonly webhookEvents: number;
  readonly guestSessions: number;
}

/**
 * Removes, once a night, the rows that nobody reads after ninety days (D-472): what the jobs wrote down of their runs,
 * what the mail and WhatsApp providers reported, with the addresses in it, and the sessions of guests' links, which end
 * within a day. None of it is a record of AMPM's business: what came of an event is on the message or the reply itself.
 * What Razorpay reported stays, as the payments do. The history (`audit_events`) and the messages (`notifications`) stay until AMPM says how long to keep them.
 */
@Injectable()
export class OldRowsService implements OnModuleInit {
  constructor(
    private readonly jobs: JobQueue,
    private readonly rows: OldRowsRepository,
    private readonly prisma: PrismaService,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(oldRowsJob, async () => {
      await this.run();
    });
    if (this.env.JOB_WORKER) await this.jobs.scheduleRepeatable(oldRowsJob, OLD_ROWS_CRON, {});
  }

  /** One night's work. Table after table, so that a run that fails has still done what it said. */
  async run(now: Date = new Date()): Promise<OldRowsRemoved> {
    const before = new Date(now.getTime() - ROWS_KEPT_DAYS * 24 * 60 * 60 * 1000);
    const removed = await recordedRun(this.prisma, oldRowsJob.name, now, async () => ({
      jobRuns: await this.rows.jobRuns(before),
      webhookEvents: await this.rows.webhookEvents(before),
      guestSessions: await this.rows.guestSessions(before),
    }));
    this.logger.info("system.old_rows_removed", { ...removed });
    return removed;
  }
}
