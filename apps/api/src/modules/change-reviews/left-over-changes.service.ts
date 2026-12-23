import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { z } from "zod";

import { AppLogger } from "../../common/logger.service.js";
import { PrismaService } from "../../db/prisma.service.js";
import { ENV, type Env } from "../../env.js";
import { JobQueue } from "../../jobs/job-queue.js";
import { defineJob } from "../../jobs/job.types.js";
import { WeddingChangesRepository } from "../changes/wedding-changes.repository.js";
import { ChangeReviews } from "./change-reviews.service.js";

/** The large changes no job got to, recorded on a `job_runs` row. */
export const leftOverChangesJob = defineJob("weddings.left_over_changes", z.object({}));
/** Hourly, at twenty past. */
export const LEFT_OVER_CHANGES_CRON = "20 * * * *";

const TEN_MINUTES = 10 * 60 * 1000;
/** The most in one run; the next hour takes the rest. */
const TAKE = 200;

interface Outcome {
  readonly given: number;
  readonly failed: number;
}

/**
 * Gives out the large changes whose own job never ran, or failed each time it tried: the queue was down as
 * somebody moved a wedding, and nobody else would ever be told of it.
 */
@Injectable()
export class LeftOverChanges implements OnModuleInit {
  constructor(
    private readonly jobs: JobQueue,
    private readonly noted: WeddingChangesRepository,
    private readonly reviews: ChangeReviews,
    private readonly prisma: PrismaService,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(leftOverChangesJob, async () => {
      await this.run();
    });
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(leftOverChangesJob, LEFT_OVER_CHANGES_CRON, {});
    }
  }

  /** Gives out what was left over and records the run; returns how many went. */
  async run(now: Date = new Date()): Promise<Outcome> {
    const { name: jobName } = leftOverChangesJob;
    const idempotencyKey = `${jobName}.${now.toISOString()}`;
    const data = { jobName, idempotencyKey, startedAt: new Date() };
    const run = await this.prisma.jobRun.create({ data });
    const outcome = await this.giveOut(new Date(now.getTime() - TEN_MINUTES));
    await this.prisma.jobRun.update({
      where: { id: run.id },
      data: {
        status: outcome.failed > 0 ? "failed" : "succeeded",
        detailJson: { ...outcome },
        finishedAt: new Date(),
      },
    });
    return outcome;
  }

  private async giveOut(before: Date): Promise<Outcome> {
    let given = 0;
    let failed = 0;
    for (const id of await this.noted.leftOver(before, TAKE)) {
      try {
        await this.reviews.giveOut(id);
        given += 1;
      } catch (error) {
        failed += 1;
        this.logger.warn("weddings.change_not_given_out", { id, error: String(error) });
      }
    }
    return { given, failed };
  }
}
