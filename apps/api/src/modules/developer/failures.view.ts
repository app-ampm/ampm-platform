import type { FailedJob } from "@ampm/core";

import type { KeptFailure } from "../../jobs/job.types.js";

/** The failures of one job: from its own record of its runs, or from the queue. */
export type JobFailures = KeptFailure;

export interface FoundFailures {
  /** From `job_runs`, one for each job that keeps a record there. */
  readonly runs: readonly JobFailures[];
  /** From the queue, one for each job. */
  readonly kept: readonly JobFailures[];
  /** When each job with a record last went well. */
  readonly worked: ReadonlyMap<string, Date>;
}

const LONGEST = 300;

/**
 * The last line of an error that says something, as it may be shown: a mail server repeats the address it refused, and
 * the address of a service can hold its password.
 *
 * @example
 * problemLine("550 <asha@example.com>: no such user"); // "550 <[address]>: no such user"
 */
export function problemLine(error: string | null): string | null {
  const line = (error ?? "")
    .split("\n")
    .findLast((one) => one.trim())
    ?.trim();
  if (!line) return null;
  return line
    .replace(/(https?:\/\/[^\s?@]+)\?\S*/g, "$1")
    .replace(/[^\s<>"'(),;]+@[^\s<>"'(),;]+/g, "[address]")
    .replace(/\+?\d(?:[\s-]?\d){7,}/g, "[number]")
    .slice(0, LONGEST);
}

/**
 * Each job once, the newest failure first. A job that keeps a record writes its failure down there and the queue does so
 * too, so the two are one, and the record knows of every try.
 */
export function toFailedJobs({ runs, kept, worked }: FoundFailures): FailedJob[] {
  const recorded = new Map(runs.map((run) => [run.name, run]));
  const queued = new Map(kept.map((failure) => [failure.name, failure]));
  return [...new Set([...recorded.keys(), ...queued.keys()])]
    .map((name) => {
      const both = [recorded.get(name), queued.get(name)].filter((one) => one !== undefined);
      const last = both.reduce((a, b) => (b.at > a.at ? b : a));
      const workedAt = worked.get(name);
      const keepsRecord = recorded.has(name) || workedAt !== undefined;
      return {
        name,
        at: last.at.toISOString(),
        times: both[0]?.times ?? 1,
        problem: problemLine(last.error),
        hasWorkedSince: keepsRecord ? workedAt !== undefined && workedAt > last.at : null,
      };
    })
    .toSorted((a, b) => b.at.localeCompare(a.at));
}
