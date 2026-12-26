import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { z } from "zod";

import { AppLogger } from "../../common/logger.service.js";
import { ENV, type Env } from "../../env.js";
import { JobQueue } from "../../jobs/job-queue.js";
import { defineJob } from "../../jobs/job.types.js";
import { CheckNotices } from "./check-notices.js";
import { CheckRecord, type CheckAt } from "./check-record.service.js";
import { ChecksRepository } from "./checks.repository.js";

/** Exceptions whose time is up (D-402). */
export const endedExceptionsJob = defineJob("readiness.exceptions_end", z.object({}));
/** Every five minutes: a check opened again late is a function that goes live without it. */
export const ENDED_EXCEPTIONS_CRON = "*/5 * * * *";

/**
 * Opens a check again once the time of its exception is up, which may take its function back from ready, and tells those
 * who see to it. Going live asks for the time itself, so these minutes never let a function through. A run that finds
 * nothing leaves no trace; an exception that was ended or answered anew meanwhile stays as it is.
 */
@Injectable()
export class EndedExceptions implements OnModuleInit {
  constructor(
    private readonly jobs: JobQueue,
    private readonly checks: ChecksRepository,
    private readonly record: CheckRecord,
    private readonly notices: CheckNotices,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(endedExceptionsJob, async () => {
      await this.run();
    });
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(endedExceptionsJob, ENDED_EXCEPTIONS_CRON, {});
    }
  }

  /** Ends them; returns how many. */
  async run(now: Date = new Date()): Promise<number> {
    let ended = 0;
    for (const at of await this.checks.exceptionsOver(now)) {
      try {
        if (await this.end(at, now)) ended += 1;
      } catch (error) {
        const { checkId } = at;
        this.logger.warn("readiness.exception_end_failed", { checkId, error: String(error) });
      }
    }
    return ended;
  }

  private async end(at: CheckAt, now: Date): Promise<boolean> {
    const { row, isChanged } = await this.record.write(at, async (row, tx) => {
      const isOver = row.exceptionUntil !== null && row.exceptionUntil <= now;
      if (row.exceptionStatus !== "allowed" || !isOver) return null;
      await this.checks.update(at.checkId, { exceptionStatus: "ended" }, null, tx);
      const before = { exception: "allowed" };
      return { action: "update", before, after: { exception: "ended" } };
    });
    if (isChanged) await this.notices.ended(at.projectId, row.ownerUserId, null);
    return isChanged;
  }
}
