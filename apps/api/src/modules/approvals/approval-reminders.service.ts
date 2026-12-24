import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { indiaDate, indiaDay } from "@ampm/core";
import { z } from "zod";

import { AppLogger } from "../../common/logger.service.js";
import { PrismaService } from "../../db/prisma.service.js";
import { ENV, type Env } from "../../env.js";
import { JobQueue } from "../../jobs/job-queue.js";
import { defineJob } from "../../jobs/job.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import { ApprovalNotices } from "./approval-notices.js";
import { ApprovalsRepository, type ApprovalRow } from "./approvals.repository.js";

/** The family's reminder of an answer AMPM is waiting for (D-317), recorded on a `job_runs` row. */
export const approvalRemindersJob = defineJob("approvals.reminders", z.object({}));
/** Daily at 03:30 UTC, 09:00 in India. */
export const APPROVAL_REMINDERS_CRON = "30 3 * * *";
const DAY_MS = 24 * 60 * 60 * 1000;

interface Outcome {
  readonly sent: number;
  readonly failed: number;
}

/**
 * Whether the reminder due before an approval's day has gone. One that AMPM sent earlier than that, by hand,
 * doesn't stand in for it.
 *
 * @example
 * hasReminded({ remindedAt: tenDaysBefore, answerBy }, 2); // false
 */
export function hasReminded(
  { remindedAt, answerBy }: Pick<ApprovalRow, "remindedAt" | "answerBy">,
  daysBefore: number,
): boolean {
  if (remindedAt === null) return false;
  const from = new Date(answerBy.getTime() - daysBefore * DAY_MS);
  return indiaDate(remindedAt) >= from;
}

/**
 * Reminds a wedding's family of an answer AMPM is waiting for, once, `approvals.policy` days before the day
 * they were asked to answer by (0 turns it off). A claim (`reminded_at`) comes first, so a second run or
 * worker never repeats one; moving the day clears it. One asked for today is not reminded today. Registered
 * on boot, scheduled daily in the worker only.
 */
@Injectable()
export class ApprovalReminders implements OnModuleInit {
  constructor(
    private readonly jobs: JobQueue,
    private readonly approvals: ApprovalsRepository,
    private readonly notices: ApprovalNotices,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(approvalRemindersJob, async () => {
      await this.run();
    });
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(approvalRemindersJob, APPROVAL_REMINDERS_CRON, {});
    }
  }

  /** Sends the day's reminders and records the run; returns how many went. */
  async run(now: Date = new Date()): Promise<Outcome> {
    const run = await this.prisma.jobRun.create({
      data: {
        jobName: approvalRemindersJob.name,
        idempotencyKey: `${approvalRemindersJob.name}.${now.toISOString()}`,
        startedAt: new Date(),
      },
    });
    const outcome = await this.remind(now);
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

  private async remind(now: Date): Promise<Outcome> {
    const { remindDaysBefore: days } = await this.config.get("approvals.policy");
    if (days === 0) return { sent: 0, failed: 0 };
    const due = await this.approvals.due(indiaDate(now), indiaDate(now, days));
    let sent = 0;
    let failed = 0;
    for (const approval of due) {
      if (indiaDay(approval.requestedAt) === indiaDay(now) || hasReminded(approval, days)) continue;
      try {
        if (!(await this.approvals.claimReminder(approval, now))) continue;
        await this.notices.reminded(approval);
        sent += 1;
      } catch (error) {
        failed += 1;
        const { id } = approval;
        this.logger.warn("approvals.reminder_failed", { id, error: String(error) });
      }
    }
    return { sent, failed };
  }
}
