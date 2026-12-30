import type { z } from "zod";

/**
 * The retry policy applied before a job is dead-lettered (BullMQ `attempts` + exponential backoff), and how fast the
 * worker takes its jobs: `concurrency` at the same time (one unless said otherwise), and no more than `perSecond`
 * started in a second, for a provider that counts. The inline driver runs one at a time and never waits.
 */
export interface JobPolicy {
  readonly attempts: number;
  readonly backoffMs: number;
  readonly concurrency?: number;
  readonly perSecond?: number;
}

/** A typed job: a stable name, the Zod schema its payload must satisfy, and its retry policy. */
export interface JobDefinition<T> {
  readonly name: string;
  readonly schema: z.ZodType<T>;
  readonly policy: JobPolicy;
}

/**
 * Declares a job. Defaults: three attempts with one second of exponential backoff (api.md).
 *
 * @example
 * export const sendNotification = defineJob("notification.send", notificationJob);
 */
export function defineJob<T>(
  name: string,
  schema: z.ZodType<T>,
  policy: Partial<JobPolicy> = {},
): JobDefinition<T> {
  return {
    name,
    schema,
    policy: { ...policy, attempts: policy.attempts ?? 3, backoffMs: policy.backoffMs ?? 1000 },
  };
}

/** Runs one job; throwing asks the driver to retry per the job's policy, then dead-letter. */
export type JobHandler<T> = (payload: T) => Promise<void>;

/**
 * Runs once when a job is dead-lettered (every attempt failed), to release anything the queued state
 * held — e.g. a notification clears its render variables and marks the row `failed` (D-044, api.md).
 * It must not throw; the driver logs the dead-letter regardless.
 */
export type JobDeadLetterHandler<T> = (payload: T) => Promise<void>;

export interface EnqueueOptions {
  /** De-duplicates: enqueuing the same key again is a no-op (BullMQ `jobId`, or the inline seen-set). */
  readonly idempotencyKey?: string;
}

/** The transport behind the queue: inline in development and tests, BullMQ on Redis in production. */
export interface JobDriver {
  register(
    name: string,
    policy: JobPolicy,
    run: (payload: unknown) => Promise<void>,
    onDeadLetter?: (payload: unknown) => Promise<void>,
  ): void;
  /**
   * Called once every module has started: from here on the workers take jobs, and a job registered later starts by
   * itself. A no-op inline, where a job runs as it is enqueued.
   */
  start(): void;
  enqueue(name: string, payload: unknown, options: EnqueueOptions): Promise<void>;
  /**
   * Schedules a job on a cron pattern, and keeps it scheduled for as long as the worker runs, also when Redis forgets it
   * (D-450). A no-op inline, where there is no scheduler.
   */
  scheduleRepeatable(name: string, cronPattern: string, payload: unknown): Promise<void>;
  /** Releases resources (the BullMQ/Redis connections); a no-op for the inline driver. */
  close(): Promise<void>;
}

export const JOB_DRIVER = Symbol("JOB_DRIVER");
