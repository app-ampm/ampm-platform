import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { z } from "zod";

import { AppLogger } from "../../../common/logger.service.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { ENV, type Env } from "../../../env.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import { STORAGE_ADAPTER, type StorageAdapter } from "../../../storage/storage.types.js";
import { thumbnailKeyOf, webKeyOf } from "../../media/media-content.js";
import { HotelFormFilesRepository } from "./hotel-form-files.repository.js";

/** The hourly expiry of files registered and never sent; see HotelFormFileSweepService. */
export const fileSweepJob = defineJob("hotel_form.files.expire", z.object({}));

/** Every hour at :23 (UTC on the server), clear of the challenge sweep at :17 and the jobs on the hour. */
export const FILE_SWEEP_CRON = "23 * * * *";

/** How many files one pass of a run expires; a run repeats passes until none is left. */
export const FILE_SWEEP_BATCH = 200;

/** The most passes one run makes, so a run always ends; the next hour's run takes the rest. */
const MAX_PASSES = 50;

/**
 * Expires every file registered and never sent by the end of its place (D-197 §5), giving its place back,
 * and removes any bytes a cut-off send left under its planned key, with a photo's renditions. A send that
 * still holds a fresh claim is left for the next run. Registered on boot, scheduled hourly in the worker
 * only, each run recorded on `job_runs`. Idempotent: an expired file is not matched again, and removing
 * an object that is not there does nothing.
 */
@Injectable()
export class HotelFormFileSweepService implements OnModuleInit {
  constructor(
    private readonly jobs: JobQueue,
    private readonly files: HotelFormFilesRepository,
    private readonly prisma: PrismaService,
    private readonly logger: AppLogger,
    @Inject(STORAGE_ADAPTER) private readonly storage: StorageAdapter,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(fileSweepJob, async () => {
      await this.run();
    });
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(fileSweepJob, FILE_SWEEP_CRON, {});
    }
  }

  /** Expires the files past their place by `now` and records the run; answers how many it expired. */
  async run(now: Date = new Date()): Promise<number> {
    const run = await this.prisma.jobRun.create({
      data: {
        jobName: fileSweepJob.name,
        idempotencyKey: `${fileSweepJob.name}.${now.toISOString().slice(0, 13)}`,
        startedAt: new Date(),
      },
    });
    let expired: number;
    try {
      expired = await this.expireAll(now);
    } catch (error) {
      await this.recordFailure(run.id, error);
      throw error;
    }
    await this.prisma.jobRun.update({
      where: { id: run.id },
      data: { status: "succeeded", detailJson: { expired }, finishedAt: new Date() },
    });
    if (expired > 0) this.logger.info("hotel_form.files_expired", { expired });
    return expired;
  }

  private async expireAll(now: Date): Promise<number> {
    let expired = 0;
    for (let pass = 0; pass < MAX_PASSES; pass += 1) {
      const batch = await this.files.expire(now, FILE_SWEEP_BATCH);
      for (const file of batch) {
        if (file.storageKey === null) continue;
        const keys = [file.storageKey, webKeyOf(file.storageKey), thumbnailKeyOf(file.storageKey)];
        await Promise.all(keys.map((key) => this.storage.deleteObject(key)));
      }
      expired += batch.length;
      if (batch.length < FILE_SWEEP_BATCH) break;
    }
    return expired;
  }

  /** Marks the run failed; if even that write fails, it logs and gives up. */
  private async recordFailure(runId: string, error: unknown): Promise<void> {
    const message = (error instanceof Error ? error.message : String(error)).slice(0, 1024);
    try {
      await this.prisma.jobRun.update({
        where: { id: runId },
        data: { status: "failed", error: message, finishedAt: new Date() },
      });
    } catch (recordError) {
      this.logger.warn("hotel_form.files.record_failed", { error: String(recordError) });
    }
  }
}
