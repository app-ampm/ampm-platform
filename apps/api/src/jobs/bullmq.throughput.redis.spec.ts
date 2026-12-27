import { randomUUID } from "node:crypto";

import { createMemoryLogger } from "@ampm/core";
import { Queue } from "bullmq";
import { Redis } from "ioredis";
import { afterEach, describe, expect, it } from "vitest";

import { BullMqJobDriver } from "./bullmq.driver.js";
import type { JobPolicy } from "./job.types.js";

const REDIS_URL = process.env.REDIS_URL;
const TWENTY_MINUTES_MS = 20 * 60 * 1000;

/** How a queue behaves with many messages in it at once; it needs a real Redis, as `bullmq.driver.redis.spec.ts` does. */
describe.skipIf(!REDIS_URL)("BullMqJobDriver under load", () => {
  const closing: (() => Promise<unknown>)[] = [];

  /** A driver with one job, and all that ran of it. */
  function start(policy: Partial<JobPolicy>, run: (id: number) => Promise<void>) {
    const driver = new BullMqJobDriver(REDIS_URL as string, createMemoryLogger().logger, true);
    const name = `test.load.${randomUUID()}`;
    driver.register(name, { attempts: 5, backoffMs: 1, ...policy }, async (payload) =>
      run((payload as { readonly id: number }).id),
    );
    driver.start();
    const connection = new Redis(REDIS_URL as string, { maxRetriesPerRequest: null });
    const queue = new Queue(name, { connection });
    closing.push(
      () => queue.obliterate({ force: true }),
      () => driver.close(),
      () => queue.close(),
      () => connection.quit(),
    );
    const add = (ids: readonly number[]) =>
      Promise.all(ids.map((id) => driver.enqueue(name, { id }, { idempotencyKey: `load.${id}` })));
    return { queue, add };
  }

  /** Resolves once `isDone` says so; the test's own time limit is the budget. */
  async function until(isDone: () => boolean): Promise<void> {
    while (!isDone()) await new Promise((resolve) => setTimeout(resolve, 20));
  }

  afterEach(async () => {
    for (const close of closing.splice(0)) await close();
  });

  it("AC-34.4: drains 20,000 messages queued at once, and loses and gives up on none", async () => {
    const MANY = 20_000;
    const ran = new Set<number>();
    const refusedOnce = new Set<number>();
    const { queue, add } = start({ concurrency: 5 }, async (id) => {
      // Every hundredth is refused once, as a provider under load does.
      if (id % 100 === 0 && !refusedOnce.has(id)) {
        refusedOnce.add(id);
        throw new Error("busy");
      }
      ran.add(id);
    });
    const from = Date.now();
    const all = Array.from({ length: MANY }, (_, id) => id);
    for (let at = 0; at < MANY; at += 1000) await add(all.slice(at, at + 1000));
    await until(() => ran.size === MANY);
    expect(Date.now() - from).toBeLessThan(TWENTY_MINUTES_MS);
    expect(await queue.getJobCounts("failed", "waiting", "delayed")).toEqual({
      failed: 0,
      waiting: 0,
      delayed: 0,
    });
  }, 120_000);

  it("keeps to the messages a second a provider allows", async () => {
    const at: number[] = [];
    const { add } = start({ concurrency: 5, perSecond: 10 }, async () => {
      at.push(Date.now());
    });
    await add(Array.from({ length: 30 }, (_, id) => id));
    await until(() => at.length === 30);
    expect((at.at(-1) ?? 0) - (at[0] ?? 0)).toBeGreaterThanOrEqual(1900);
  }, 20_000);
});
