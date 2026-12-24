import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { indiaDate } from "@ampm/core";
import { z } from "zod";

import { AppLogger } from "../../common/logger.service.js";
import { PrismaService } from "../../db/prisma.service.js";
import { ENV, type Env } from "../../env.js";
import { JobQueue } from "../../jobs/job-queue.js";
import { defineJob } from "../../jobs/job.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import { WeddingLedger } from "../crm/ledger/wedding-ledger.js";
import { MilestonesRepository } from "./milestones.repository.js";
import { OwedRepository, type InvoicedMilestone } from "./owed.repository.js";
import { PaymentNotices } from "./payment-notices.js";
import { reminderDue } from "./reminder-days.js";

/** The family's reminder of an invoice AMPM sent them (TW-82, D-325), recorded on a `job_runs` row. */
export const paymentRemindersJob = defineJob("payments.reminders", z.object({}));
/** Daily at 03:35 UTC, 09:05 in India, after the approvals' reminders. */
export const PAYMENT_REMINDERS_CRON = "35 3 * * *";

interface Outcome {
  readonly sent: number;
  readonly failed: number;
}

/**
 * Reminds a wedding's family of an invoice, before it is due and while it is late, on the days
 * `finance.payment_reminders` sets. One some of whose money was given back is left to a person, and so is a
 * wedding on hold or closed. A claim (`reminded_at`) comes first, so a second run or worker never repeats one.
 */
@Injectable()
export class PaymentReminders implements OnModuleInit {
  constructor(
    private readonly jobs: JobQueue,
    private readonly owed: OwedRepository,
    private readonly milestones: MilestonesRepository,
    private readonly ledger: WeddingLedger,
    private readonly notices: PaymentNotices,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(paymentRemindersJob, async () => {
      await this.run();
    });
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(paymentRemindersJob, PAYMENT_REMINDERS_CRON, {});
    }
  }

  /** Sends the day's reminders and records the run; returns how many went. */
  async run(now: Date = new Date()): Promise<Outcome> {
    const run = await this.prisma.jobRun.create({
      data: {
        jobName: paymentRemindersJob.name,
        idempotencyKey: `${paymentRemindersJob.name}.${now.toISOString()}`,
        startedAt: new Date(),
      },
    });
    const outcome = await this.sendDue(now);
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

  private async sendDue(now: Date): Promise<Outcome> {
    const policy = await this.config.get("finance.payment_reminders");
    const invoiced = await this.owed.invoiced(indiaDate(now, policy.remindDaysBefore));
    const givenBack = await this.givenBack(invoiced);
    let sent = 0;
    let failed = 0;
    for (const milestone of invoiced) {
      const key = reminderDue(milestone, policy, now);
      if (key === null || givenBack.has(milestone.id)) continue;
      try {
        if (!(await this.milestones.claimReminder(milestone, now))) continue;
        await this.notices.reminded(milestone.projectId, milestone.id, key);
        sent += 1;
      } catch (error) {
        failed += 1;
        const { id } = milestone;
        this.logger.warn("payments.reminder_failed", { id, error: String(error) });
      }
    }
    return { sent, failed };
  }

  /** Those of these some of whose money AMPM gave back. */
  private async givenBack(milestones: readonly InvoicedMilestone[]): Promise<ReadonlySet<string>> {
    const ids = milestones.map(({ id }) => id);
    const entries = await this.ledger.on("payment_milestone", ids);
    return new Set(
      entries.flatMap(({ refundOfPaymentId, relatedId }) =>
        refundOfPaymentId !== null && relatedId !== null ? [relatedId] : [],
      ),
    );
  }
}
