import type { LogFields } from "@ampm/core";
import { Queue, Worker } from "bullmq";
import { Redis } from "ioredis";

import { within } from "../common/within.js";
import type {
  EnqueueOptions,
  JobDriver,
  JobPolicy,
  JobsDepth,
  JobsHealth,
  KeptFailure,
} from "./job.types.js";
import { runOptions } from "./run-options.js";
import { ScheduleKeeper, type JobLogger, type ScheduleTiming } from "./schedule-keeper.js";
import { WorkerBeat, type BeatOptions } from "./worker-beat.js";

/** How long Redis has to answer a question about itself. */
const ANSWER_MS = 1000;
/** And to give back the failures of every queue, for a page that somebody opened. */
const FAILURES_MS = 5000;

/** How often the worker looks after itself; a test asks for more often. */
export interface DriverTiming extends Partial<ScheduleTiming> {
  readonly beat?: Partial<BeatOptions>;
}

interface Registration {
  readonly policy: JobPolicy;
  readonly run: (payload: unknown) => Promise<void>;
  readonly onDeadLetter?: (payload: unknown) => Promise<void>;
}

/** The last job of a queue that failed for good, and how many it keeps; null when there is none. */
async function failuresOf(queue: Queue): Promise<KeptFailure | null> {
  const [[last], times] = await Promise.all([queue.getFailed(0, 0), queue.getFailedCount()]);
  if (!last) return null;
  const at = new Date(last.finishedOn ?? last.timestamp);
  return { name: queue.name, at, times: Math.max(times, 1), error: last.failedReason ?? null };
}

/**
 * The production transport: a BullMQ queue per job name on a shared Redis connection, with `jobId`
 * de-duplication (idempotency), `attempts` and exponential `backoff`. A job still failing after its
 * attempts stays in BullMQ's failed set (the dead-letter) for a while (`KEPT_FAILURES`). Workers run only in the
 * worker process (`runWorkers`); the API process registers queues so it can enqueue but consumes nothing. A worker
 * takes no job before `start()`, so what waited in Redis over a restart finds every module ready for it. From then on it
 * also looks after the schedules, which a Redis that restarts by itself forgets (D-450, ScheduleKeeper), and says that it
 * is there (D-454, WorkerBeat).
 */
export class BullMqJobDriver implements JobDriver {
  private readonly connection: Redis;
  private readonly registrations = new Map<string, Registration>();
  private readonly queues = new Map<string, Queue>();
  private readonly workers: Worker[] = [];
  private readonly schedules: ScheduleKeeper;
  private readonly heart: WorkerBeat;
  private hasStarted = false;

  constructor(
    redisUrl: string,
    private readonly logger: JobLogger,
    private readonly runWorkers: boolean,
    { beat, ...timing }: DriverTiming = {},
  ) {
    // maxRetriesPerRequest must be null for the blocking connection BullMQ workers use.
    this.connection = new Redis(redisUrl, { maxRetriesPerRequest: null });
    this.schedules = new ScheduleKeeper(logger, timing);
    const isAtWork = () => this.workers.every((worker) => worker.isRunning());
    this.heart = new WorkerBeat(this.connection, isAtWork, beat);
  }

  register(
    name: string,
    policy: JobPolicy,
    run: (payload: unknown) => Promise<void>,
    onDeadLetter?: (payload: unknown) => Promise<void>,
  ): void {
    this.registrations.set(name, { policy, run, onDeadLetter });
    this.queue(name);
    if (!this.runWorkers) return;
    const worker = new Worker(name, async (job) => run(job.data), {
      connection: this.connection,
      autorun: false,
      concurrency: policy.concurrency ?? 1,
      ...(policy.perSecond === undefined
        ? {}
        : { limiter: { max: policy.perSecond, duration: 1000 } }),
    });
    worker.on("failed", (job, error) => {
      if (!job || job.attemptsMade < (job.opts.attempts ?? 1)) return;
      const fields: LogFields = { job: name, id: job.id ?? null, error: String(error) };
      // Release the queued state (clear the invite token, mark the row failed) before logging, so the
      // dead-letter is terminal and holds no secret at rest (D-044); a failing handler must not mask it.
      void this.deadLetter(name, job.data).finally(() =>
        this.logger.error("job.dead_lettered", fields, error),
      );
    });
    this.workers.push(worker);
    if (this.hasStarted) this.run(worker);
  }

  start(): void {
    if (this.hasStarted) return;
    this.hasStarted = true;
    for (const worker of this.workers) this.run(worker);
    if (!this.runWorkers) return;
    this.schedules.start();
    this.heart.start();
    this.connection.on("ready", () => {
      void this.schedules.check();
      void this.heart.beat();
    });
  }

  /** Lets a worker take jobs until it is closed; a loop that breaks is reported as BullMQ's `autorun` reports it. */
  private run(worker: Worker): void {
    worker.run().catch((error: Error) => worker.emit("error", error));
  }

  private async deadLetter(name: string, payload: unknown): Promise<void> {
    const handler = this.registrations.get(name)?.onDeadLetter;
    if (!handler) return;
    try {
      await handler(payload);
    } catch (error) {
      const fields: LogFields = { job: name, error: String(error) };
      this.logger.error("job.dead_letter_handler_failed", fields, error);
    }
  }

  async enqueue(name: string, payload: unknown, options: EnqueueOptions): Promise<void> {
    const registration = this.registrations.get(name);
    if (!registration) throw new Error(`No handler registered for job "${name}"`);
    await this.queue(name).add(name, payload, {
      // BullMQ 6 refuses a custom jobId that contains ':' unless it splits into exactly three segments
      // (Job.addJob), so idempotency keys must not use ':' as a separator — callers use '.' (A1). A
      // bad key would throw here, which the Redis-backed driver test guards against.
      ...(options.idempotencyKey !== undefined ? { jobId: options.idempotencyKey } : {}),
      ...runOptions(registration.policy),
    });
  }

  async enqueueIfLost(name: string, payload: unknown, idempotencyKey: string): Promise<boolean> {
    const queue = this.queue(name);
    const job = await queue.getJob(idempotencyKey);
    if (job && !(await job.isFailed())) return false;
    await job?.remove();
    await this.enqueue(name, payload, { idempotencyKey });
    return true;
  }

  async scheduleRepeatable(name: string, cronPattern: string, payload: unknown): Promise<void> {
    const registration = this.registrations.get(name);
    if (!registration) throw new Error(`No handler registered for job "${name}"`);
    await this.schedules.add(name, {
      queue: this.queue(name),
      pattern: cronPattern,
      payload,
      policy: registration.policy,
    });
  }

  async failures(): Promise<readonly KeptFailure[] | null> {
    if (this.connection.status !== "ready") return null;
    const asked = [...this.queues.values()].map((queue) => failuresOf(queue));
    try {
      return (await within(FAILURES_MS, Promise.all(asked))).filter((one) => one !== null);
    } catch {
      return null;
    }
  }

  async depth(): Promise<JobsDepth | null> {
    if (this.connection.status !== "ready") return null;
    const asked = [...this.queues.values()].map((queue) => queue.getJobCounts("wait", "active"));
    try {
      const counts = await within(ANSWER_MS, Promise.all(asked));
      const sum = (state: string) => counts.reduce((total, one) => total + (one[state] ?? 0), 0);
      return { waiting: sum("wait"), running: sum("active") };
    } catch {
      return null;
    }
  }

  async health(): Promise<JobsHealth> {
    const away: JobsHealth = { isStoreUp: false, isWorkerUp: false };
    if (this.connection.status !== "ready") return away;
    try {
      return { isStoreUp: true, isWorkerUp: await within(ANSWER_MS, this.heart.isHeard()) };
    } catch {
      return away;
    }
  }

  async close(): Promise<void> {
    this.schedules.stop();
    this.heart.stop();
    await Promise.all(this.workers.map((worker) => worker.close()));
    await Promise.all([...this.queues.values()].map((queue) => queue.close()));
    await this.connection.quit();
  }

  private queue(name: string): Queue {
    const existing = this.queues.get(name);
    if (existing) return existing;
    const queue = new Queue(name, { connection: this.connection });
    this.queues.set(name, queue);
    return queue;
  }
}
