import { appPlatform, updateStep, type UpdateJob } from "@ampm/core";

import type { UpdateJobRow } from "./updates.repository.js";

/** One job for the page. A step or phone system this version doesn't know is left out, not passed on. */
export function toUpdateJob(row: UpdateJobRow): UpdateJob {
  const step = updateStep.safeParse(row.step);
  const platform = appPlatform.safeParse(row.platform);
  return {
    id: row.id,
    kind: row.kind,
    status: row.status,
    step: step.success ? step.data : null,
    commit: row.commit,
    message: row.message,
    platform: platform.success ? platform.data : null,
    problem: row.problem,
    log: row.log,
    requestedBy: row.requester.name,
    requestedAt: row.createdAt.toISOString(),
    startedAt: row.startedAt?.toISOString() ?? null,
    finishedAt: row.finishedAt?.toISOString() ?? null,
  };
}
