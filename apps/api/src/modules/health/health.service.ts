import { createRequire } from "node:module";

import { Inject, Injectable } from "@nestjs/common";
import type { HealthResponse } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { JobQueue } from "../../jobs/job-queue.js";
import type { JobsHealth } from "../../jobs/job.types.js";
import {
  RESTRICTED_STORE,
  STORAGE_ADAPTER,
  type StorageAdapter,
} from "../../storage/storage.types.js";

const { version } = createRequire(import.meta.url)("../../../package.json") as { version: string };
const startedAt = Date.now();

type Checks = HealthResponse["checks"];
const upOr = (isUp: boolean) => (isUp ? "ok" : "down");

/**
 * Whether the parts AMPM runs on answer: the database, Redis, the files and the worker (D-454). Each is asked for a second
 * at most. Whether a worker is there is known from Redis alone, so nothing is said of it while Redis is away.
 */
@Injectable()
export class HealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobQueue,
    @Inject(STORAGE_ADAPTER) private readonly files: StorageAdapter,
    @Inject(RESTRICTED_STORE) private readonly restricted: StorageAdapter | null,
  ) {}

  async check(): Promise<HealthResponse> {
    const [database, jobs, files] = await Promise.all([
      this.prisma.ping(),
      this.jobs.health(),
      this.areFilesReady(),
    ]);
    const checks = { database: upOr(database), files: upOr(files), ...jobChecks(jobs) } as const;
    return {
      status: Object.values(checks).includes("down") ? "degraded" : "ok",
      version,
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      checks,
    };
  }

  private async areFilesReady(): Promise<boolean> {
    const ready = await Promise.all([this.files.isReady(), this.restricted?.isReady() ?? true]);
    return ready.every(Boolean);
  }
}

function jobChecks(jobs: JobsHealth | null): Pick<Checks, "redis" | "worker"> {
  if (!jobs) return { redis: "skipped", worker: "skipped" };
  if (!jobs.isStoreUp) return { redis: "down", worker: "skipped" };
  return { redis: "ok", worker: upOr(jobs.isWorkerUp) };
}

/**
 * Whether this API can serve people: everything it uses itself answers. A worker that is silent leaves `degraded`, which
 * the uptime check tells of, but takes nothing from the API, whose own container is as healthy as before.
 */
export function isUsable({
  checks: { worker: _worker, ...own },
}: Pick<HealthResponse, "checks">): boolean {
  return !Object.values(own).includes("down");
}
