import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { indiaDate, isGuestListOn } from "@ampm/core";
import { z } from "zod";

import { AppLogger } from "../../../common/logger.service.js";
import { ENV, type Env } from "../../../env.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import { ConfigService } from "../../admin/config/config.service.js";
import { tellByWedding } from "../../projects/tell-by-wedding.js";
import { RideChangesRepository } from "./ride-changes.repository.js";
import { RideNotices } from "./ride-notices.js";

/** Looks for people whose seat in a car is not right any more (AC-11.3, D-388). */
export const rideChangesJob = defineJob("travel.rides_changed", z.object({}));
/** Every five minutes, as for the rooms: a family that changes its flight is told of once. */
export const RIDE_CHANGES_CRON = "*/5 * * * *";

/**
 * Tells the hospitality team when somebody who has a seat in a car no longer comes, or travels on another day, at
 * another time or not at all. It looks at the answers and the journeys themselves, however they got there. The claim on
 * each comes before the word goes out, so a run that is repeated tells nobody twice.
 */
@Injectable()
export class RideChanges implements OnModuleInit {
  constructor(
    private readonly jobs: JobQueue,
    private readonly config: ConfigService,
    private readonly changes: RideChangesRepository,
    private readonly notices: RideNotices,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(rideChangesJob, async () => {
      await this.run();
    });
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(rideChangesJob, RIDE_CHANGES_CRON, {});
    }
  }

  /** Answers how many weddings' teams were told. */
  async run(now: Date = new Date()): Promise<number> {
    if (!isGuestListOn(await this.config.getFresh("feature.flags"))) return 0;
    await this.changes.forgetSettled();
    return tellByWedding(await this.changes.untold(indiaDate(now)), {
      claim: (ids) => this.changes.claim(ids, now),
      tell: async (projectId, people) => {
        await this.notices.changed(projectId);
        this.logger.info("travel.rides_changed", { projectId, people });
      },
    });
  }
}
