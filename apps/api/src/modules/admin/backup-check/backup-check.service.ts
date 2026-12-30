import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { z } from "zod";

import { ENV, type Env } from "../../../env.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import { NoticeSender } from "../notification/notice-sender.js";
import {
  StaffAlertRecipients,
  SUPER_ADMIN_ALERT_ROLES,
} from "../notification/staff-alert-recipients.js";
import { BackupCheckRepository } from "./backup-check.repository.js";
import {
  BACKUP_CHECK_JOB_NAME,
  BACKUPS,
  isLate,
  watchedBackups,
  type Backup,
} from "./backup-check.rules.js";

export const backupCheckJob = defineJob(BACKUP_CHECK_JOB_NAME, z.object({}));

/** Every hour at ten past. */
export const BACKUP_CHECK_CRON = "10 * * * *";

/** Told again after this long: an hour short of a day, so that it comes at the same time every day. */
const REPEAT_MS = 23 * 60 * 60 * 1000;

/**
 * Tells the Super Admins when a night has gone by without a backup (D-451, AC-22.3). A backup that fails, that never
 * starts or whose machinery is gone looks the same from here: the newest one that was made is too old. So nothing has to
 * report its own failure, and the silence itself is what is noticed. They hear of it in the app and by email, once a day
 * until there is a new one.
 */
@Injectable()
export class BackupCheckService implements OnModuleInit {
  constructor(
    private readonly jobs: JobQueue,
    private readonly runs: BackupCheckRepository,
    private readonly sender: NoticeSender,
    private readonly staff: StaffAlertRecipients,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    const watched = watchedBackups(this.env);
    this.jobs.register(backupCheckJob, async () => {
      await this.run(watched);
    });
    if (this.env.JOB_WORKER && watched.length > 0) {
      await this.jobs.scheduleRepeatable(backupCheckJob, BACKUP_CHECK_CRON, {});
    }
  }

  /** Looks at each backup that should be there, tells of what is late, and records the look. */
  async run(
    watched: readonly Backup[],
    now: Date = new Date(),
  ): Promise<{ readonly late: readonly Backup[] }> {
    const id = await this.runs.start(now);
    try {
      const late: Backup[] = [];
      for (const backup of watched) if (await this.checkOne(backup, now)) late.push(backup);
      await this.runs.succeed(id, late);
      return { late };
    } catch (error) {
      await this.runs.fail(id, String(error));
      throw error;
    }
  }

  /** Whether the backup is late; if so, those who haven't heard of it today are told. */
  private async checkOne(backup: Backup, now: Date): Promise<boolean> {
    const { jobName, notice } = BACKUPS[backup];
    const last = (await this.runs.lastGood(jobName)) ?? (await this.runs.firstLook());
    if (!last || !isLate(last.at, now)) return false;
    const since = new Date(now.getTime() - REPEAT_MS);
    // The notice hangs on the last good run, so a later gap is a new one, and is told of at once.
    const who = async () => {
      const ids = await this.staff.ids(SUPER_ADMIN_ALERT_ROLES);
      return this.sender.notToldSince(ids, notice, last.id, since);
    };
    const subject = { entityType: "job_run", entityId: last.id };
    await this.sender.tell(who, notice, subject, "system.backup_check.notice_failed");
    return true;
  }
}
