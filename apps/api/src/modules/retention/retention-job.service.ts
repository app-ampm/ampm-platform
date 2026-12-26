import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { z } from "zod";

import type { KeptForATime } from "../../common/kept-for-a-time.js";
import { PrismaService } from "../../db/prisma.service.js";
import { ENV, type Env } from "../../env.js";
import { JobQueue } from "../../jobs/job-queue.js";
import { defineJob } from "../../jobs/job.types.js";
import { NoticeSender } from "../admin/notification/notice-sender.js";
import {
  StaffAlertRecipients,
  SUPER_ADMIN_ALERT_ROLES,
} from "../admin/notification/staff-alert-recipients.js";
import { RetentionErasures } from "./retention-erasures.service.js";
import { KEPT_FOR_A_TIME } from "./retention-kinds.js";
import { RetentionRepository } from "./retention.repository.js";

/** The daily look at what was kept long enough (D-395), recorded on a `job_runs` row. */
export const retentionJob = defineJob("retention.proposals", z.object({}));
/** Daily at 04:10 UTC, 09:40 in India, once the day's other reminders are out. */
export const RETENTION_CRON = "10 4 * * *";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

interface Outcome {
  /** New proposals, and what was agreed to earlier and still could not be done. */
  readonly proposed: number;
  readonly unfinished: number;
}

/**
 * Looks every day for what was kept long enough and proposes it to the Super Admins (Q8, Q17, AC-15.8). It deletes nothing
 * of its own accord: all it erases is what somebody agreed to and could not be done at once. The Super Admins hear of the
 * new ones together, and once a week of those whose day has passed without an answer.
 */
@Injectable()
export class RetentionJob implements OnModuleInit {
  constructor(
    private readonly jobs: JobQueue,
    private readonly repo: RetentionRepository,
    private readonly erasures: RetentionErasures,
    private readonly sender: NoticeSender,
    private readonly staff: StaffAlertRecipients,
    private readonly prisma: PrismaService,
    @Inject(KEPT_FOR_A_TIME) private readonly kinds: readonly KeptForATime[],
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(retentionJob, async () => {
      await this.run();
    });
    if (this.env.JOB_WORKER) await this.jobs.scheduleRepeatable(retentionJob, RETENTION_CRON, {});
  }

  /** The day's look, recorded; a yes that still could not be carried out marks the run as failed. */
  async run(now: Date = new Date()): Promise<Outcome> {
    const { name } = retentionJob;
    const idempotencyKey = `${name}.${now.toISOString()}`;
    const data = { jobName: name, idempotencyKey, startedAt: new Date() };
    const { id } = await this.prisma.jobRun.create({ data });
    const unfinished = await this.erasures.finishAll(now);
    const added = await this.propose(now);
    await this.tell(added, now);
    const outcome = { proposed: added.length, unfinished };
    const status = unfinished > 0 ? "failed" : "succeeded";
    const finished = { status, detailJson: outcome, finishedAt: new Date() } as const;
    await this.prisma.jobRun.update({ where: { id }, data: finished });
    return outcome;
  }

  private async propose(now: Date): Promise<string[]> {
    const clock = await this.erasures.clock(now);
    const added: string[] = [];
    for (const kept of this.kinds) {
      await kept.freshen(clock);
      const due = await kept.due(clock);
      added.push(...(await this.repo.propose(kept.kind, due, { today: clock.today, now })));
    }
    return added;
  }

  private async tell([added]: readonly string[], now: Date): Promise<void> {
    const { today } = await this.erasures.clock(now);
    const late = await this.repo.claimLate(today, new Date(now.getTime() - WEEK_MS), now);
    if (added) await this.say("retention.due", added);
    if (late) await this.say("retention.late", late);
  }

  private say(key: "retention.due" | "retention.late", entityId: string): Promise<void> {
    const who = () => this.staff.ids(SUPER_ADMIN_ALERT_ROLES);
    const proposal = { entityType: "retention_proposal", entityId };
    return this.sender.tell(who, key, proposal, "retention.notice_failed");
  }
}
