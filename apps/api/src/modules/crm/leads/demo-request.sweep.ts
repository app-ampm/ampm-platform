import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { z } from "zod";

import { AppLogger } from "../../../common/logger.service.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { ENV, type Env } from "../../../env.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import { DemoRequestsRepository } from "./demo-requests.repository.js";
import { SalesNotices } from "./sales-notices.js";

/** The look at requests for the demo whose code was never typed; see DemoRequestSweep. */
export const demoRequestSweepJob = defineJob("crm.demo_requests.sweep", z.object({}));

const MINUTE_MS = 60_000;
/** Long enough for a slow email and a second code; short enough for a call while they still think of it. */
const TELL_SALES_AFTER_MS = 15 * MINUTE_MS;
const END_AFTER_MS = 60 * MINUTE_MS;

/**
 * Nobody who asks for the demo is lost (D-442). Somebody who hasn't got in a quarter of an hour after asking is told to
 * Sales once, who ring them or open it by hand; after an hour the request ends and its addresses go. Every five minutes,
 * in the worker only (on demand inline, in development and tests), each run recorded on `job_runs`.
 */
@Injectable()
export class DemoRequestSweep implements OnModuleInit {
  constructor(
    private readonly jobs: JobQueue,
    private readonly requests: DemoRequestsRepository,
    private readonly sales: SalesNotices,
    private readonly prisma: PrismaService,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(demoRequestSweepJob, async () => {
      await this.run();
    });
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(demoRequestSweepJob, "*/5 * * * *", {});
    }
  }

  /** Answers how many Sales heard of and how many ended. */
  async run(now: Date = new Date()): Promise<{ told: number; ended: number }> {
    const run = await this.prisma.jobRun.create({
      data: {
        jobName: demoRequestSweepJob.name,
        idempotencyKey: `${demoRequestSweepJob.name}.${now.toISOString()}`,
        startedAt: now,
      },
    });
    const { told, failed } = await this.tellSales(now);
    const ended = await this.requests.endAbandoned(new Date(now.getTime() - END_AFTER_MS), now);
    await this.prisma.jobRun.update({
      where: { id: run.id },
      data: {
        status: failed > 0 ? "failed" : "succeeded",
        detailJson: { told, failed, ended },
        finishedAt: new Date(),
      },
    });
    if (told + ended > 0) this.logger.info("crm.demo_requests.swept", { told, ended });
    return { told, ended };
  }

  /** Claimed before it is told, so that two runs never tell it twice; given back when nobody could be told. */
  private async tellSales(now: Date): Promise<{ told: number; failed: number }> {
    const waiting = await this.requests.listUntold(new Date(now.getTime() - TELL_SALES_AFTER_MS));
    let told = 0;
    let failed = 0;
    for (const { id, leadId, ownerUserId } of waiting) {
      if (!(await this.requests.claimUntold(id, now))) continue;
      if (await this.sales.tell(leadId, "crm.demo_requested", ownerUserId)) told += 1;
      else {
        failed += 1;
        await this.requests.releaseUntold(id);
      }
    }
    return { told, failed };
  }
}
