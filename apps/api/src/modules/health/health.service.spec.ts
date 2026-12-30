import { describe, expect, it } from "vitest";

import type { PrismaService } from "../../db/prisma.service.js";
import type { JobQueue } from "../../jobs/job-queue.js";
import type { JobsHealth } from "../../jobs/job.types.js";
import type { StorageAdapter } from "../../storage/storage.types.js";
import { HealthService, isUsable } from "./health.service.js";

/* What `GET /health` says when a part of the server is away (D-454). */

interface Parts {
  readonly database?: boolean;
  readonly jobs?: JobsHealth | null;
  readonly files?: boolean;
  /** The store of identity documents; left out where it is not set up. */
  readonly restricted?: boolean;
}

const ALL_UP: JobsHealth = { isStoreUp: true, isWorkerUp: true };
const store = (isReady: boolean) => ({ isReady: async () => isReady }) as unknown as StorageAdapter;

async function look({ database = true, jobs = ALL_UP, files = true, restricted }: Parts) {
  const health = await new HealthService(
    { ping: async () => database } as unknown as PrismaService,
    { health: async () => jobs } as unknown as JobQueue,
    store(files),
    restricted === undefined ? null : store(restricted),
  ).check();
  return { status: health.status, checks: health.checks, isUsable: isUsable(health) };
}

describe("The health check (D-454)", () => {
  it("is ok while every part answers", async () => {
    expect(await look({ restricted: true })).toEqual({
      status: "ok",
      checks: { database: "ok", redis: "ok", files: "ok", worker: "ok" },
      isUsable: true,
    });
  });

  it("is degraded, and not to be used, without the database, Redis or the files", async () => {
    const away = { isStoreUp: false, isWorkerUp: false };
    expect(await look({ database: false })).toMatchObject({
      status: "degraded",
      checks: { database: "down" },
      isUsable: false,
    });
    // Whether a worker is there is known from Redis alone.
    expect(await look({ jobs: away })).toMatchObject({
      status: "degraded",
      checks: { redis: "down", worker: "skipped" },
      isUsable: false,
    });
    for (const parts of [{ files: false }, { restricted: false }]) {
      expect(await look(parts)).toMatchObject({
        status: "degraded",
        checks: { files: "down" },
        isUsable: false,
      });
    }
  });

  it("is degraded while no worker is heard, though the API itself still serves people", async () => {
    expect(await look({ jobs: { isStoreUp: true, isWorkerUp: false } })).toMatchObject({
      status: "degraded",
      checks: { redis: "ok", worker: "down" },
      isUsable: true,
    });
  });

  it("asks for neither Redis nor a worker where jobs run in the API itself", async () => {
    expect(await look({ jobs: null })).toMatchObject({
      status: "ok",
      checks: { redis: "skipped", worker: "skipped" },
      isUsable: true,
    });
  });
});
