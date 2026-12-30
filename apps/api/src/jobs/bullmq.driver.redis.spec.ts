import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

import { createMemoryLogger } from "@ampm/core";
import { Queue } from "bullmq";
import { Redis } from "ioredis";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";

import { BullMqJobDriver } from "./bullmq.driver.js";
import type { JobPolicy } from "./job.types.js";

const REDIS_URL = process.env.REDIS_URL;

/** A promise a handler can resolve from inside the worker, so the test can await the async processing. */
function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

/** Rejects if the worker never runs within the budget, so a wiring regression fails fast rather than hanging. */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_resolve, reject) =>
      setTimeout(() => reject(new Error(`timed out after ${ms}ms`)), ms),
    ),
  ]);
}

/** Takes a queue out of Redis with all it holds: a repeatable job left there would come due for ever. */
async function forget(name: string): Promise<void> {
  const connection = new Redis(REDIS_URL as string, { maxRetriesPerRequest: null });
  const queue = new Queue(name, { connection });
  await queue.obliterate({ force: true });
  await queue.close();
  await connection.quit();
}

/**
 * The production transport can only be exercised against a real Redis, so this runs only where
 * REDIS_URL is set — CI's api job sets it for this one file (the inline driver covers everything else
 * and the API's e2e keeps running jobs inline). It is D-031's missing Redis-backed driver test, and it
 * guards A1: a notification idempotency key (`notification.send.<uuid>`) must be a valid BullMQ jobId.
 */
describe.skipIf(!REDIS_URL)("BullMqJobDriver against Redis", () => {
  const drivers: BullMqJobDriver[] = [];

  /** A driver whose workers have not started: the state between two modules' start. */
  function makeWaitingDriver(): BullMqJobDriver {
    const { logger } = createMemoryLogger();
    const driver = new BullMqJobDriver(REDIS_URL as string, logger, true);
    drivers.push(driver);
    return driver;
  }

  /** A driver that takes jobs, so a job registered on it starts by itself. */
  function makeDriver(): BullMqJobDriver {
    const driver = makeWaitingDriver();
    driver.start();
    return driver;
  }

  afterEach(async () => {
    while (drivers.length > 0) await drivers.pop()?.close();
  });

  it("tells of the jobs that failed for good: the last of each, and how many there are (D-452)", async () => {
    const driver = makeDriver();
    const name = `test.failures.${randomUUID()}`;
    onTestFinished(() => forget(name));
    driver.register(name, { attempts: 1, backoffMs: 1 }, async (payload) => {
      throw new Error(`refused ${(payload as { id: number }).id}`);
    });
    for (const id of [1, 2]) {
      await driver.enqueue(name, { id }, {});
      await vi.waitFor(async () => {
        const mine = (await driver.failures())?.find((failure) => failure.name === name);
        expect(mine).toMatchObject({ times: id, error: `refused ${id}`, at: expect.any(Date) });
      }, 5_000);
    }
  });

  it("knows of no failures while Redis is away, and says so", async () => {
    const { logger } = createMemoryLogger();
    const driver = new BullMqJobDriver("redis://127.0.0.1:1", logger, false);
    drivers.push(driver);
    expect(await driver.failures()).toBeNull();
  });

  it("enqueues with a notification-shaped idempotency key and runs the handler (A1)", async () => {
    const driver = makeDriver();
    const name = `test.send.${randomUUID()}`;
    const ran = deferred<unknown>();
    driver.register(name, { attempts: 1, backoffMs: 1 }, async (payload) => {
      ran.resolve(payload);
    });
    const notificationId = randomUUID();
    // The key BullMQ previously refused: `notification.send:<uuid>` threw "Custom Id cannot contain :".
    // With the '.' separator it is accepted and the worker runs the job.
    await expect(
      driver.enqueue(
        name,
        { notificationId },
        { idempotencyKey: `notification.send.${notificationId}` },
      ),
    ).resolves.toBeUndefined();
    await expect(withTimeout(ran.promise, 5_000)).resolves.toEqual({ notificationId });
  });

  it("retries a throwing job and runs the dead-letter handler after the final attempt", async () => {
    const driver = makeDriver();
    const name = `test.fail.${randomUUID()}`;
    let attempts = 0;
    const deadLettered = deferred<unknown>();
    driver.register(
      name,
      { attempts: 2, backoffMs: 1 },
      async () => {
        attempts += 1;
        throw new Error("boom");
      },
      async (payload) => {
        deadLettered.resolve(payload);
      },
    );
    const id = randomUUID();
    await driver.enqueue(name, { id }, { idempotencyKey: `test.fail.${id}` });
    await expect(withTimeout(deadLettered.promise, 10_000)).resolves.toEqual({ id });
    expect(attempts).toBe(2);
  });

  describe("a job that may have been lost (D-452)", () => {
    /** A job of the test's own, and the queue it is in. */
    function make(policy: JobPolicy, run: (payload: unknown) => Promise<void>) {
      const driver = makeWaitingDriver();
      const name = `test.lost.${randomUUID()}`;
      driver.register(name, policy, run);
      const connection = new Redis(REDIS_URL as string, { maxRetriesPerRequest: null });
      const queue = new Queue(name, { connection });
      onTestFinished(async () => {
        await queue.obliterate({ force: true });
        await queue.close();
        await connection.quit();
      });
      return { driver, name, queue };
    }

    it("is enqueued again when Redis has forgotten it, and left alone while it waits", async () => {
      const ran: unknown[] = [];
      const { driver, name, queue } = make({ attempts: 1, backoffMs: 1 }, async (payload) => {
        ran.push(payload);
      });
      await driver.enqueue(name, { n: 1 }, { idempotencyKey: "row.1" });
      expect(await driver.enqueueIfLost(name, { n: 1 }, "row.1")).toBe(false);
      await queue.obliterate({ force: true }); // what a Redis with nothing on disk does when it restarts

      expect(await driver.enqueueIfLost(name, { n: 1 }, "row.1")).toBe(true);
      expect(await driver.enqueueIfLost(name, { n: 1 }, "row.1")).toBe(false);
      driver.start();

      await vi.waitFor(() => expect(ran).toEqual([{ n: 1 }]), 5_000);
    });

    it("is left alone between two tries, and runs again once it had failed for good", async () => {
      let isBroken = true;
      let runs = 0;
      const { driver, name, queue } = make({ attempts: 2, backoffMs: 400 }, async () => {
        runs += 1;
        if (isBroken) throw new Error("boom");
      });
      driver.start();
      await driver.enqueue(name, {}, { idempotencyKey: "row.1" });
      await vi.waitFor(async () => expect(await queue.getDelayedCount()).toBe(1), 5_000);
      expect(await driver.enqueueIfLost(name, {}, "row.1")).toBe(false);
      await vi.waitFor(async () => expect(await queue.getFailedCount()).toBe(1), 5_000);
      expect(runs).toBe(2);

      isBroken = false;
      expect(await driver.enqueueIfLost(name, {}, "row.1")).toBe(true);

      await vi.waitFor(() => expect(runs).toBe(3), 5_000);
      await vi.waitFor(async () => expect(await queue.getFailedCount()).toBe(0), 5_000);
    });

    it("keeps the newest thousand that failed, for a month", async () => {
      const { driver, name, queue } = make({ attempts: 1, backoffMs: 1 }, async () => undefined);
      await driver.enqueue(name, {}, { idempotencyKey: "row.1" });
      const job = await queue.getJob("row.1");
      expect(job?.opts.removeOnFail).toEqual({ count: 1000, age: 30 * 24 * 60 * 60 });
    });
  });

  it("takes no job before it is started, and then every one that waited, once", async () => {
    const driver = makeWaitingDriver();
    const name = `test.waiting.${randomUUID()}`;
    const ran: unknown[] = [];
    driver.register(name, { attempts: 1, backoffMs: 1 }, async (payload) => {
      ran.push(payload);
    });
    await driver.enqueue(name, { n: 1 }, {});
    await driver.enqueue(name, { n: 2 }, {});
    await delay(300);
    expect(ran).toEqual([]);

    driver.start();
    driver.start(); // a second call changes nothing

    await vi.waitFor(() => expect(ran).toEqual([{ n: 1 }, { n: 2 }]), 5_000);
  });

  it("keeps a repeatable job that came due while the modules were starting", async () => {
    const driver = makeWaitingDriver();
    const name = `test.repeat.${randomUUID()}`;
    onTestFinished(() => forget(name)); // after the driver has closed
    let runs = 0;
    driver.register(name, { attempts: 1, backoffMs: 1 }, async () => {
      runs += 1;
    });
    await driver.scheduleRepeatable(name, "* * * * * *", {}); // every second
    await delay(1_300);
    expect(runs).toBe(0);

    driver.start();

    await vi.waitFor(() => expect(runs).toBeGreaterThanOrEqual(2), 5_000); // the one that was due, and the next
  });

  it("closes at once when it is stopped before it was started, and leaves the job waiting", async () => {
    const driver = makeWaitingDriver();
    const name = `test.stopped.${randomUUID()}`;
    let runs = 0;
    const run = async () => {
      runs += 1;
    };
    driver.register(name, { attempts: 1, backoffMs: 1 }, run);
    await driver.enqueue(name, {}, {});

    await withTimeout(driver.close(), 5_000);
    drivers.splice(drivers.indexOf(driver), 1);
    expect(runs).toBe(0);

    makeDriver().register(name, { attempts: 1, backoffMs: 1 }, run); // the next process finds it
    await vi.waitFor(() => expect(runs).toBe(1), 5_000);
  });
});
