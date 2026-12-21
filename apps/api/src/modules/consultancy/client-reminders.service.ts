import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { z } from "zod";

import { AppLogger } from "../../common/logger.service.js";
import { PrismaService } from "../../db/prisma.service.js";
import { ENV, type Env } from "../../env.js";
import { JobQueue } from "../../jobs/job-queue.js";
import { defineJob } from "../../jobs/job.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import { BookingMilestonesRepository } from "./booking-milestones.repository.js";
import { BookingNotices } from "./booking-notices.js";
import {
  reminderWindow,
  type ReminderDue,
  type ReminderWindow,
} from "./client-reminders.window.js";
import { SiteVisitsRepository } from "./site-visits.repository.js";

/** The client's reminders of their visits and booking steps (D-265), recorded on a `job_runs` row. */
export const clientRemindersJob = defineJob("consultancy.client_reminders", z.object({}));
/** Daily at 03:30 UTC, 09:00 in India. */
export const CLIENT_REMINDERS_CRON = "30 3 * * *";

/** The parts of a repository a reminder needs: what is due one, and the claim that sends it once. */
interface Remindable {
  dueReminders(window: ReminderWindow): Promise<ReminderDue[]>;
  claimReminder(id: string, now: Date): Promise<boolean>;
}

interface Outcome {
  readonly visits: number;
  readonly steps: number;
  readonly failed: number;
}

/**
 * Reminds a client of a confirmed hotel visit, and of a booking step of theirs that is still open, once
 * each, `consultancy.client_notices` days ahead (D-265). A claim (`client_reminded_at`) comes first, so a
 * second run or worker never repeats one; moving the day clears it. Registered on boot, scheduled daily in
 * the worker only.
 */
@Injectable()
export class ClientRemindersService implements OnModuleInit {
  constructor(
    private readonly jobs: JobQueue,
    private readonly visits: SiteVisitsRepository,
    private readonly milestones: BookingMilestonesRepository,
    private readonly notices: BookingNotices,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(clientRemindersJob, async () => {
      await this.run();
    });
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(clientRemindersJob, CLIENT_REMINDERS_CRON, {});
    }
  }

  /** Sends the day's reminders and records the run; returns how many of each went. */
  async run(now: Date = new Date()): Promise<Outcome> {
    const run = await this.prisma.jobRun.create({
      data: {
        jobName: clientRemindersJob.name,
        idempotencyKey: `${clientRemindersJob.name}.${now.toISOString()}`,
        startedAt: new Date(),
      },
    });
    const days = await this.config.get("consultancy.client_notices");
    const visits = await this.remind(this.visits, "visit.reminder", days.visitReminderDays, now);
    const steps = await this.remind(
      this.milestones,
      "booking.step_due_soon",
      days.stepReminderDays,
      now,
    );
    const outcome = {
      visits: visits.sent,
      steps: steps.sent,
      failed: visits.failed + steps.failed,
    };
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

  private async remind(
    source: Remindable,
    key: string,
    days: number,
    now: Date,
  ): Promise<{ sent: number; failed: number }> {
    const window = reminderWindow(days, now);
    const due = window ? await source.dueReminders(window) : [];
    let sent = 0;
    let failed = 0;
    for (const { id, enquiryId } of due) {
      try {
        if (!(await source.claimReminder(id, now))) continue;
        await this.notices.toClient(enquiryId, key);
        sent += 1;
      } catch (error) {
        failed += 1;
        this.logger.warn("consultancy.client_reminder_failed", { key, id, error: String(error) });
      }
    }
    return { sent, failed };
  }
}
