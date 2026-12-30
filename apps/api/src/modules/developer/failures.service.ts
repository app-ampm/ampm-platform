import { Injectable } from "@nestjs/common";
import { failures, type Failures } from "@ampm/core";

import { JobQueue } from "../../jobs/job-queue.js";
import type { Principal } from "../../policy/principal.types.js";
import { FailedMessages, SEND_JOB_NAMES } from "../admin/notification/failed-messages.service.js";
import { FailuresRepository } from "./failures.repository.js";
import { toFailedJobs } from "./failures.view.js";
import { superAdminOnly } from "./super-admin-only.js";

const LOOKS_BACK_MS = 30 * 86_400_000;

/**
 * What the server could not do by itself in the last thirty days, for a Super Admin (D-452): its jobs, from their own
 * records and from the queue, and the messages. A job that sends messages is left out, since each message is there itself.
 */
@Injectable()
export class FailuresService {
  constructor(
    private readonly runs: FailuresRepository,
    private readonly messages: FailedMessages,
    private readonly jobs: JobQueue,
  ) {}

  async read(principal: Principal, now: Date = new Date()): Promise<Failures> {
    superAdminOnly(principal);
    const since = new Date(now.getTime() - LOOKS_BACK_MS);
    const [recorded, queued, messages] = await Promise.all([
      this.runs.failedRuns(since),
      this.jobs.failures(),
      this.messages.since(since),
    ]);
    const kept = (queued ?? []).filter(({ name, at }) => at >= since && !SEND_JOB_NAMES.has(name));
    const names = [...recorded, ...kept].map(({ name }) => name);
    const worked = await this.runs.lastWorked(names, since);
    return failures.parse({
      isQueueHeard: queued !== null,
      jobs: toFailedJobs({ runs: recorded, kept, worked }),
      messages: messages.newest,
      messageCount: messages.count,
    });
  }
}
