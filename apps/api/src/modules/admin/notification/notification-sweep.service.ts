import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { z } from "zod";

import { AppLogger } from "../../../common/logger.service.js";
import { ENV, type Env } from "../../../env.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import { NotificationRepository } from "./notification.repository.js";
import { NotificationSender } from "./notification-sender.service.js";

export const notificationSweepJob = defineJob("notification.sweep", z.object({}));

/** Every minute. */
export const NOTIFICATION_SWEEP_CRON = "* * * * *";

/** Longer than a message takes from its row to its job, so that only one that got lost is picked up. */
const LEFT_AFTER_MS = 2 * 60 * 1000;
/** The oldest first; what is left waits a minute more. */
const BATCH = 500;

/**
 * Sends the messages whose job got lost (D-452). A message is a row first and a job right after, so a server that stops
 * between the two, or a Redis that restarts with nothing on disk, leaves a row nobody comes for: a sign-in code or an
 * invitation among them. A message whose job is still there, also one that is between two tries, is left alone.
 */
@Injectable()
export class NotificationSweep implements OnModuleInit {
  constructor(
    private readonly repository: NotificationRepository,
    private readonly sender: NotificationSender,
    private readonly jobs: JobQueue,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(notificationSweepJob, async () => {
      await this.run();
    });
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(notificationSweepJob, NOTIFICATION_SWEEP_CRON, {});
    }
  }

  /** Answers how many messages had lost their job. */
  async run(now: Date = new Date()): Promise<number> {
    const before = new Date(now.getTime() - LEFT_AFTER_MS);
    let lost = 0;
    for (const row of await this.repository.leftQueued(before, BATCH)) {
      if (await this.sender.enqueueIfLost(row)) lost += 1;
    }
    if (lost > 0) this.logger.warn("notification.left_queued", { count: lost });
    return lost;
  }
}
