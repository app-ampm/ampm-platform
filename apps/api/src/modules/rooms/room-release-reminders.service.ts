import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { indiaDate } from "@ampm/core";
import { z } from "zod";

import { AppLogger } from "../../common/logger.service.js";
import { PrismaService } from "../../db/prisma.service.js";
import { ENV, type Env } from "../../env.js";
import { JobQueue } from "../../jobs/job-queue.js";
import { defineJob } from "../../jobs/job.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import { NoticeSender } from "../admin/notification/notice-sender.js";
import { StaffAlertRecipients } from "../admin/notification/staff-alert-recipients.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { RoomBlocksRepository } from "./room-blocks.repository.js";

/** The team's word that rooms go back to a hotel soon (D-382), recorded on a `job_runs` row. */
export const roomReleaseJob = defineJob("rooms.release_reminders", z.object({}));
/** Daily at 03:50 UTC, 09:20 in India, after the invoices' reminders. */
export const ROOM_RELEASE_CRON = "50 3 * * *";

interface Outcome {
  readonly told: number;
  readonly failed: number;
}

/**
 * Tells whoever runs a wedding, and the Hotel team, that rooms go back to a hotel soon: once for each day they go back
 * on, as many days before as `rooms.release` says, so a deadline does not pass with rooms nobody will sleep in. A
 * wedding hears of all its rooms at once. A claim comes first, so a second run or worker never repeats one.
 */
@Injectable()
export class RoomReleaseReminders implements OnModuleInit {
  constructor(
    private readonly jobs: JobQueue,
    private readonly blocks: RoomBlocksRepository,
    private readonly records: WeddingRecords,
    private readonly sender: NoticeSender,
    private readonly staff: StaffAlertRecipients,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(roomReleaseJob, async () => {
      await this.run();
    });
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(roomReleaseJob, ROOM_RELEASE_CRON, {});
    }
  }

  /** Tells the day's teams and records the run; returns how many weddings were told of. */
  async run(now: Date = new Date()): Promise<Outcome> {
    const { name } = roomReleaseJob;
    const idempotencyKey = `${name}.${now.toISOString()}`;
    const data = { jobName: name, idempotencyKey, startedAt: new Date() };
    const { id } = await this.prisma.jobRun.create({ data });
    const outcome = await this.tellDue(now);
    const status = outcome.failed > 0 ? "failed" : "succeeded";
    const finished = { status, detailJson: { ...outcome }, finishedAt: new Date() } as const;
    await this.prisma.jobRun.update({ where: { id }, data: finished });
    return outcome;
  }

  private async tellDue(now: Date): Promise<Outcome> {
    const { remindDaysBefore } = await this.config.get("rooms.release");
    const due = await this.blocks.dueBack(indiaDate(now), indiaDate(now, remindDaysBefore));
    const byWedding = new Map<string, string[]>();
    for (const { id, projectId, roomsBlocked, roomsReleased } of due) {
      if (roomsReleased < roomsBlocked) {
        byWedding.set(projectId, [...(byWedding.get(projectId) ?? []), id]);
      }
    }
    let told = 0;
    let failed = 0;
    for (const [projectId, ids] of byWedding) {
      try {
        if (!(await this.blocks.claimReminder(ids, now))) continue;
        await this.tell(projectId);
        told += 1;
      } catch (error) {
        failed += 1;
        this.logger.warn("rooms.release_reminder_failed", { projectId, error: String(error) });
      }
    }
    return { told, failed };
  }

  private async tell(projectId: string): Promise<void> {
    const who = async () => {
      const [seats, hotelTeam] = await Promise.all([
        this.records.teamsOf([projectId]),
        this.staff.ids(["HT"]),
      ]);
      const leads = seats.filter(({ isLead }) => isLead).map(({ id }) => id);
      return [...new Set([...leads, ...hotelTeam])];
    };
    const wedding = { entityType: "wedding_project", entityId: projectId };
    await this.sender.tell(who, "rooms.release_near", wedding, "rooms.notice_failed");
  }
}
