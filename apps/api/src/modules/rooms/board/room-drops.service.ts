import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { indiaDate, isGuestListOn } from "@ampm/core";
import { z } from "zod";

import { AppLogger } from "../../../common/logger.service.js";
import { ENV, type Env } from "../../../env.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import { ConfigService } from "../../admin/config/config.service.js";
import { RoomDropsRepository } from "./room-drops.repository.js";
import { RoomingNotices } from "./rooming-notices.js";

/** Looks for people who have a room and no longer come (AC-11.2, D-383). */
export const roomDropsJob = defineJob("rooms.people_dropped", z.object({}));
/** Every five minutes: a household that says no for all of its people is told of once. */
export const ROOM_DROPS_CRON = "*/5 * * * *";

/**
 * Tells the hospitality team when somebody who has a room no longer comes. It looks at the answers themselves, however
 * they got there: a guest's own reply, a call, somebody taken off the list, a function called off. The claim on each
 * comes before the word goes out, so a run that is repeated tells nobody twice.
 */
@Injectable()
export class RoomDrops implements OnModuleInit {
  constructor(
    private readonly jobs: JobQueue,
    private readonly config: ConfigService,
    private readonly drops: RoomDropsRepository,
    private readonly notices: RoomingNotices,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(roomDropsJob, async () => {
      await this.run();
    });
    if (this.env.JOB_WORKER) await this.jobs.scheduleRepeatable(roomDropsJob, ROOM_DROPS_CRON, {});
  }

  /** Answers how many weddings' teams were told. */
  async run(now: Date = new Date()): Promise<number> {
    if (!isGuestListOn(await this.config.getFresh("feature.flags"))) return 0;
    await this.drops.forgetReturned();
    const byWedding = new Map<string, string[]>();
    for (const { id, projectId } of await this.drops.untold(indiaDate(now))) {
      byWedding.set(projectId, [...(byWedding.get(projectId) ?? []), id]);
    }
    let told = 0;
    for (const [projectId, ids] of byWedding) {
      if (!(await this.drops.claim(ids, now))) continue;
      await this.notices.dropped(projectId);
      this.logger.info("rooms.people_dropped", { projectId, people: ids.length });
      told += 1;
    }
    return told;
  }
}
