import { randomUUID } from "node:crypto";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { createServer, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createMemoryLogger } from "@ampm/core";
import { Redis } from "ioredis";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";

import { BullMqJobDriver } from "./bullmq.driver.js";

const REDIS_URL = process.env.REDIS_URL;

/** What the job store and the worker say of themselves (D-454), against a real Redis. */
describe.skipIf(!REDIS_URL)("BullMqJobDriver.health", () => {
  let folder: string;
  let file: string;
  let redis: Redis;
  /** The other tests' workers beat in the same Redis. */
  let key: string;
  const drivers: BullMqJobDriver[] = [];

  function make(isWorker: boolean, url = REDIS_URL as string): BullMqJobDriver {
    const { logger } = createMemoryLogger();
    const beat = { key, file, everyMs: 50, lastsSeconds: 1 };
    const driver = new BullMqJobDriver(url, logger, isWorker, { beat });
    drivers.push(driver);
    return driver;
  }

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), "ampm-beat-"));
    file = join(folder, "worker.beat");
    redis = new Redis(REDIS_URL as string, { maxRetriesPerRequest: null });
    key = `test:beat:${randomUUID()}`;
  });
  afterEach(async () => {
    for (const driver of drivers.splice(0)) await driver.close();
    await redis.quit();
    await rm(folder, { recursive: true });
  });

  it("hears a worker once it has started, in Redis and in its own file, until it stops", async () => {
    const api = make(false);
    await vi.waitFor(async () =>
      expect(await api.health()).toEqual({ isStoreUp: true, isWorkerUp: false }),
    );
    const worker = make(true);
    worker.register("test.health", { attempts: 1, backoffMs: 1 }, async () => undefined);
    await expect(stat(file)).rejects.toThrow(/ENOENT/);

    worker.start();
    await vi.waitFor(async () => expect((await api.health()).isWorkerUp).toBe(true));
    const first = (await stat(file)).mtimeMs;
    await vi.waitFor(async () => expect((await stat(file)).mtimeMs).toBeGreaterThan(first));

    drivers.splice(drivers.indexOf(worker), 1);
    await worker.close();
    await vi.waitFor(async () => expect((await api.health()).isWorkerUp).toBe(false), 5_000);
  });

  it("never takes the API for a worker", async () => {
    const api = make(false);
    api.start();
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(await redis.exists(key)).toBe(0);
    await expect(stat(file)).rejects.toThrow(/ENOENT/);
  });

  it("says within a second or so that Redis is away, or takes connections and answers nothing", async () => {
    const sockets = new Set<Socket>();
    const silent = createServer((socket) => void sockets.add(socket));
    await new Promise<void>((resolve) => silent.listen(0, "127.0.0.1", resolve));
    onTestFinished(() => {
      for (const socket of sockets) socket.destroy();
      silent.close();
    });
    const address = silent.address();
    if (!address || typeof address === "string") throw new Error("no port");
    for (const port of [1, address.port]) {
      const connection = make(false, `redis://127.0.0.1:${port}`);
      const from = Date.now();
      expect(await connection.health()).toEqual({ isStoreUp: false, isWorkerUp: false });
      expect(Date.now() - from).toBeLessThan(2_000);
    }
  });
});
