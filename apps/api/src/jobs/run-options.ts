import type { JobsOptions } from "bullmq";

import type { JobPolicy } from "./job.types.js";

const DAY_SECONDS = 24 * 60 * 60;

/**
 * What stays of a job that failed for good, in each queue: the newest thousand, for a month. They are kept for whoever
 * looks into them (the Developer page lists them), and a failed job's key keeps the same work from being asked for again.
 */
export const KEPT_FAILURES = { count: 1000, age: 30 * DAY_SECONDS } as const;

/** How every job runs in BullMQ, whether somebody asked for it or its time came: tried again by its policy, then kept as failed. */
export function runOptions(policy: JobPolicy): JobsOptions {
  return {
    attempts: policy.attempts,
    backoff: { type: "exponential", delay: policy.backoffMs },
    removeOnComplete: true,
    removeOnFail: KEPT_FAILURES,
  };
}

/** How long after its first try each later one comes, as BullMQ's exponential backoff counts, in milliseconds. */
export function triesAt({ attempts, backoffMs }: JobPolicy): readonly number[] {
  return Array.from({ length: attempts }, (_, tries) => (2 ** tries - 1) * backoffMs);
}
