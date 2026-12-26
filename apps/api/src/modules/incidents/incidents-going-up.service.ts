import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { goesUpAt, isWeddingDayOn, type IncidentPolicy } from "@ampm/core";
import { z } from "zod";

import { AppLogger } from "../../common/logger.service.js";
import { ENV, type Env } from "../../env.js";
import { JobQueue } from "../../jobs/job-queue.js";
import { defineJob } from "../../jobs/job.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import { IncidentNotices } from "./incident-notices.js";
import { IncidentRecord, type IncidentAt } from "./incident-record.service.js";
import { IncidentsRepository } from "./incidents.repository.js";

/** Serious incidents that nobody was given in time (AC-14.2, D-411). */
export const incidentsGoingUpJob = defineJob("incidents.go_up", z.object({}));
/** Every minute: the time it takes is counted in minutes. */
export const INCIDENTS_GOING_UP_CRON = "* * * * *";

/**
 * Takes a high or critical incident up to the Super Admins once it has been nobody's for as long as AMPM allows, and
 * tells them. Counted from when the server heard of it, so a report made without a signal still has its minutes. A run
 * that finds nothing leaves no trace, and one that was given to somebody meanwhile stays where it is.
 */
@Injectable()
export class IncidentsGoingUp implements OnModuleInit {
  constructor(
    private readonly jobs: JobQueue,
    private readonly config: ConfigService,
    private readonly incidents: IncidentsRepository,
    private readonly record: IncidentRecord,
    private readonly notices: IncidentNotices,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(incidentsGoingUpJob, async () => {
      await this.run();
    });
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(incidentsGoingUpJob, INCIDENTS_GOING_UP_CRON, {});
    }
  }

  /** Takes them up; returns how many. */
  async run(now: Date = new Date()): Promise<number> {
    if (!isWeddingDayOn(await this.config.getFresh("feature.flags"))) return 0;
    const policy = await this.config.get("wedding_day.incidents");
    let raised = 0;
    for (const at of await this.incidents.waiting(now, policy)) {
      try {
        if (await this.raise(at, policy, now)) raised += 1;
      } catch (error) {
        const { incidentId } = at;
        this.logger.warn("incidents.go_up_failed", { incidentId, error: String(error) });
      }
    }
    return raised;
  }

  private async raise(at: IncidentAt, policy: IncidentPolicy, now: Date): Promise<boolean> {
    const { isChanged } = await this.record.write(at, null, (row) => {
      const due = goesUpAt(row, policy);
      if (row.status !== "open" || due === null || due > now) return null;
      return {
        patch: { status: "escalated", escalatedAt: now },
        line: { kind: "went_up", happenedAt: now },
        before: { status: "open" },
        after: { status: "escalated" },
      };
    });
    if (isChanged) await this.notices.wentUp({ projectId: at.projectId, actorId: null });
    return isChanged;
  }
}
