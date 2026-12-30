import type { LogFields, Logger } from "@ampm/core";
import type { Queue } from "bullmq";

import type { JobPolicy } from "./job.types.js";

const MINUTE_MS = 60_000;

/** The job driver only logs; this is the slice of the logger it needs. */
export type JobLogger = Pick<Logger, "info" | "warn"> & {
  error(event: string, fields?: LogFields, cause?: unknown): void;
};

/** How often the schedules are looked at, and how long past its time a run is called late. */
export interface ScheduleTiming {
  readonly checkEveryMs: number;
  readonly lateAfterMs: number;
}

const TIMING: ScheduleTiming = { checkEveryMs: MINUTE_MS, lateAfterMs: 60 * MINUTE_MS };

/** A job that runs by the clock, as its module asked for it. */
interface Plan {
  readonly queue: Queue;
  readonly pattern: string;
  readonly payload: unknown;
  readonly policy: JobPolicy;
}

/** The plan, and what was last seen of it in Redis. */
interface Schedule extends Plan {
  /** When its next run was due at the last look. */
  dueAt?: number;
  /** The run somebody was already told is late. */
  toldLateAt?: number;
}

/**
 * Looks after the jobs that run by the clock (D-450). Their schedules live in Redis alone, which keeps nothing on disk,
 * so a Redis that restarts by itself has forgotten them all: the worker looks every minute, and as soon as its
 * connection is back, and writes what is missing again. A run that came due in between is made up for at once.
 *
 * Once a worker runs, a schedule is written only when it is missing, never "again to be sure": BullMQ takes the waiting
 * run away as it writes, so writing over a schedule at the wrong moment is itself a way to lose a run.
 */
export class ScheduleKeeper {
  private readonly schedules = new Map<string, Schedule>();
  private readonly timing: ScheduleTiming;
  private timer?: NodeJS.Timeout;
  private isLooking = false;
  private isAskedAgain = false;

  constructor(
    private readonly logger: JobLogger,
    timing: Partial<ScheduleTiming> = {},
  ) {
    this.timing = { ...TIMING, ...timing };
  }

  /**
   * Schedules a job as its module starts. What Redis has of it is written over, so a new version's pattern and policy
   * count; a run that came due while no worker was there, as during an update, is made up for at once.
   */
  async add(name: string, plan: Plan): Promise<void> {
    const before = await plan.queue.getJobScheduler(name);
    await write(name, plan, isOwed(before?.next));
    const found = await plan.queue.getJobScheduler(name);
    this.schedules.set(name, { ...plan, dueAt: found?.next });
  }

  start(): void {
    this.timer = setInterval(() => void this.check(), this.timing.checkEveryMs);
    this.timer.unref();
  }

  stop(): void {
    clearInterval(this.timer);
    this.schedules.clear();
  }

  /** Looks at every schedule; asked for while it is looking, it looks once more, since Redis may have restarted. */
  async check(): Promise<void> {
    this.isAskedAgain = true;
    if (this.isLooking) return;
    this.isLooking = true;
    try {
      while (this.isAskedAgain) {
        this.isAskedAgain = false;
        await this.look();
      }
    } catch (error) {
      this.logger.warn("job.schedule_check_failed", { error: String(error) });
    } finally {
      this.isLooking = false;
    }
  }

  private async look(): Promise<void> {
    const lost: string[] = [];
    for (const [name, schedule] of this.schedules) {
      const found = await schedule.queue.getJobScheduler(name);
      if (found) {
        this.noteDue(name, schedule, found.next);
        continue;
      }
      await write(name, schedule, isOwed(schedule.dueAt));
      lost.push(name);
    }
    // An error, so that the tracker tells the developer that Redis started again by itself.
    if (lost.length > 0) {
      this.logger.error("job.schedules_lost", { count: lost.length, jobs: lost.join(", ") });
    }
  }

  /** Remembers when the job is due, and says once of each run that its time is long past: the one before it may hang. */
  private noteDue(name: string, schedule: Schedule, next: number | null | undefined): void {
    if (typeof next !== "number") return;
    schedule.dueAt = next;
    if (Date.now() - next < this.timing.lateAfterMs || schedule.toldLateAt === next) return;
    schedule.toldLateAt = next;
    this.logger.error("job.schedule_late", { job: name, dueAt: new Date(next).toISOString() });
  }
}

/** Whether a run's time has come, and nobody has run it: a job's schedule moves on as its run starts. */
function isOwed(dueAt: number | undefined): boolean {
  return dueAt !== undefined && dueAt <= Date.now();
}

/**
 * Writes the schedule, with a run at once when one is owed. Its runs carry the job's retry policy exactly as an
 * enqueued job does, so a failed one is tried again and then dead-lettered.
 */
async function write(
  name: string,
  { queue, pattern, payload, policy }: Plan,
  runsNow: boolean,
): Promise<void> {
  await queue.upsertJobScheduler(
    name,
    { pattern, ...(runsNow ? { immediately: true } : {}) },
    {
      name,
      data: payload,
      opts: {
        attempts: policy.attempts,
        backoff: { type: "exponential", delay: policy.backoffMs },
        removeOnComplete: true,
        removeOnFail: false,
      },
    },
  );
}
