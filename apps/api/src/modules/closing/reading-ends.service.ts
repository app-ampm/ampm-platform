import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { z } from "zod";

import { ENV, type Env } from "../../env.js";
import { JobQueue } from "../../jobs/job-queue.js";
import { defineJob } from "../../jobs/job.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import { WeddingArchives } from "../projects/wedding-archives.service.js";
import { ArchivingsRepository, type ArchivingRow } from "./archivings.repository.js";
import { ClosingNotices } from "./closing-notices.js";

/** The end of a family's time to read its closed wedding (AC-15.7, D-429). */
export const readingEndsJob = defineJob("closing.reading_ends", z.object({}));
/** Once a day; all of it is about days. */
export const READING_ENDS_CRON = "20 4 * * *";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Nobody is asked about the same wedding more often than this. */
const ASKED_EVERY_DAYS = 30;

const daysFrom = (moment: Date, days: number): Date => new Date(moment.getTime() + days * DAY_MS);

/**
 * Tells a family once that its last day is near, and the team once that day is over that the wedding can be archived: who
 * runs it until somebody asks for that, then the Super Admins until one of them answers. A "not yet" is left alone for as
 * long as the reminders are apart. It moves nothing itself: a yes archives, never a day (Q23).
 */
@Injectable()
export class ReadingEnds implements OnModuleInit {
  constructor(
    private readonly jobs: JobQueue,
    private readonly archives: WeddingArchives,
    private readonly archivings: ArchivingsRepository,
    private readonly notices: ClosingNotices,
    private readonly config: ConfigService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(readingEndsJob, async () => {
      await this.run();
    });
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(readingEndsJob, READING_ENDS_CRON, {});
    }
  }

  async run(now: Date = new Date()): Promise<void> {
    const { remindDays } = await this.config.get("wedding_day.closing");
    const ending = await this.archives.readUntilWithin(now, daysFrom(now, remindDays));
    for (const { id, until } of ending) {
      await this.notices.readingEnds(id, daysFrom(until, -remindDays));
    }
    const over = await this.archives.readToTheEnd(now);
    const standing = await this.archivings.ofEach(over.map(({ id }) => id));
    for (const { id } of over) await this.askAbout(id, standing.get(id), now);
  }

  private async askAbout(id: string, row: ArchivingRow | undefined, now: Date): Promise<void> {
    const since = daysFrom(now, -ASKED_EVERY_DAYS);
    if (row?.refusedAt) {
      if (row.refusedAt > since) return;
    } else if (row?.askedAt) return this.notices.archiveWaits(id, since);
    return this.notices.readingOver(id, since);
  }
}
