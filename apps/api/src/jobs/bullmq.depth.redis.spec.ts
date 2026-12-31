import { randomUUID } from "node:crypto";

import { createMemoryLogger } from "@ampm/core";
import { Queue } from "bullmq";
import { Redis } from "ioredis";
import { describe, expect, it, onTestFinished, vi } from "vitest";

import { BullMqJobDriver } from "./bullmq.driver.js";

const REDIS_URL = process.env.REDIS_URL;

/** How much work the queues hold, as the metrics tell it (D-471), against a real Redis. */
describe.skipIf(!REDIS_URL)("BullMqJobDriver.depth", () => {
  it("counts what waits and what a worker is at, over every queue", async () => {
    const [mails, reports] = [`test.depth.${randomUUID()}`, `test.depth.${randomUUID()}`];
    const { logger } = createMemoryLogger();
    const policy = { attempts: 1, backoffMs: 1 };
    let finish = () => {};
    const busy = new Promise<void>((resolve) => (finish = resolve));
    const api = new BullMqJobDriver(REDIS_URL as string, logger, false);
    const worker = new BullMqJobDriver(REDIS_URL as string, logger, true);
    onTestFinished(async () => {
      finish();
      await worker.close();
      const connection = new Redis(REDIS_URL as string, { maxRetriesPerRequest: null });
      for (const name of [mails, reports]) {
        const queue = new Queue(name, { connection });
        await queue.obliterate({ force: true });
        await queue.close();
      }
      await connection.quit();
      await api.close();
    });
    for (const name of [mails, reports]) api.register(name, policy, () => busy);
    worker.register(mails, policy, () => busy);
    await vi.waitFor(async () => expect(await api.depth()).toEqual({ waiting: 0, running: 0 }));

    for (let one = 0; one < 3; one += 1) await api.enqueue(mails, {}, {});
    await api.enqueue(reports, {}, {});
    expect(await api.depth()).toEqual({ waiting: 4, running: 0 });
    worker.start();
    await vi.waitFor(async () => expect(await api.depth()).toEqual({ waiting: 3, running: 1 }));
  });

  it("says nothing while Redis is away", async () => {
    const { logger } = createMemoryLogger();
    const driver = new BullMqJobDriver("redis://127.0.0.1:1", logger, false);
    onTestFinished(() => driver.close());
    driver.register("test.depth", { attempts: 1, backoffMs: 1 }, async () => undefined);
    expect(await driver.depth()).toBeNull();
  });
});
