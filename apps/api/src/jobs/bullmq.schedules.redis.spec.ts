import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

import { createMemoryLogger } from "@ampm/core";
import { Queue } from "bullmq";
import { Redis } from "ioredis";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BullMqJobDriver } from "./bullmq.driver.js";
import type { ScheduleTiming } from "./schedule-keeper.js";

const REDIS_URL = process.env.REDIS_URL;
const EVERY_SECOND = "* * * * * *";
const POLICY = { attempts: 1, backoffMs: 1 };
const DAY_MS = 24 * 60 * 60 * 1000;

/** A pattern that comes due once a day, `ms` from now. */
function dailyIn(ms: number): string {
  const at = new Date(Date.now() + ms);
  return `${at.getSeconds()} ${at.getMinutes()} ${at.getHours()} * * *`;
}

/**
 * The schedules over a restart (D-450). Redis keeps nothing on disk, so a Redis that restarts alone has forgotten every
 * one of them; here the keys of one queue are deleted, which leaves that queue as such a restart does. It needs a real
 * Redis, as `bullmq.driver.redis.spec.ts` does.
 */
describe.skipIf(!REDIS_URL)("The schedules against Redis", () => {
  let drivers: BullMqJobDriver[] = [];
  let entries: ReturnType<typeof createMemoryLogger>["entries"] = [];
  let connection: Redis;
  let name: string;
  let runs = 0;

  /** A worker's driver that looks after its schedules as often as `timing` says, with the job registered on it. */
  function makeWorker(
    timing: Partial<ScheduleTiming> = {},
    run = async (): Promise<void> => undefined,
    policy = POLICY,
  ): BullMqJobDriver {
    const memory = createMemoryLogger();
    entries = memory.entries;
    const driver = new BullMqJobDriver(REDIS_URL as string, memory.logger, true, timing);
    drivers.push(driver);
    driver.register(name, policy, async () => {
      runs += 1;
      await run();
    });
    return driver;
  }

  /** What Redis holds of the job's queue, gone, as after a restart. */
  async function loseEverything(): Promise<void> {
    const keys = await connection.keys(`bull:${name}:*`);
    if (keys.length > 0) await connection.del(...keys);
  }

  async function schedulerOf(job: string) {
    const queue = new Queue(job, { connection });
    const scheduler = await queue.getJobScheduler(job);
    await queue.close();
    return scheduler;
  }

  const eventsNamed = (event: string) => entries.filter((entry) => entry.event === event);

  beforeEach(() => {
    name = `test.schedule.${randomUUID()}`;
    runs = 0;
    connection = new Redis(REDIS_URL as string, { maxRetriesPerRequest: null });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    for (const driver of drivers) await driver.close();
    drivers = [];
    await loseEverything();
    await connection.quit();
  });

  it("writes a schedule again once Redis has lost it, and says so", async () => {
    const driver = makeWorker({ checkEveryMs: 200 });
    await driver.scheduleRepeatable(name, EVERY_SECOND, {});
    driver.start();
    await vi.waitFor(() => expect(runs).toBeGreaterThan(0), 4_500);

    await loseEverything();
    runs = 0;

    await vi.waitFor(() => expect(runs).toBeGreaterThanOrEqual(2), 4_500);
    expect(eventsNamed("job.schedules_lost")).toHaveLength(1);
  });

  it("does it at once when the connection to Redis comes back", async () => {
    const driver = makeWorker({ checkEveryMs: DAY_MS });
    await driver.scheduleRepeatable(name, EVERY_SECOND, {});
    driver.start();
    await vi.waitFor(() => expect(runs).toBeGreaterThan(0), 4_500);

    await loseEverything();
    runs = 0;
    (Reflect.get(driver, "connection") as Redis).disconnect(true);

    await vi.waitFor(() => expect(runs).toBeGreaterThanOrEqual(2), 4_500);
  });

  it("runs what came due while the schedule was lost, once, and goes on as planned", async () => {
    const driver = makeWorker({ checkEveryMs: 2_500 });
    await driver.scheduleRepeatable(name, dailyIn(1_500), {});
    driver.start();

    await loseEverything();

    await vi.waitFor(() => expect(runs).toBe(1), 4_500);
    await delay(300);
    expect(runs).toBe(1);
    const next = (await schedulerOf(name))?.next ?? 0;
    expect(next).toBeGreaterThan(Date.now() + DAY_MS - 10_000);
  });

  it("leaves a schedule that is there as it is", async () => {
    const upsert = vi.spyOn(Queue.prototype, "upsertJobScheduler");
    const driver = makeWorker({ checkEveryMs: 50 });
    await driver.scheduleRepeatable(name, dailyIn(60_000), {});
    driver.start();

    await delay(500);

    expect(upsert).toHaveBeenCalledTimes(1);
    expect(eventsNamed("job.schedules_lost")).toEqual([]);
  });

  it("keeps the run that came due while the worker was away, as over an update", async () => {
    const pattern = dailyIn(1_200);
    const before = makeWorker();
    await before.scheduleRepeatable(name, pattern, {});
    await before.close();
    drivers = [];
    await delay(1_700);

    const after = makeWorker();
    await after.scheduleRepeatable(name, pattern, {});
    after.start();

    await vi.waitFor(() => expect(runs).toBe(1), 4_500);
  });

  it("gives that run, and those after it, what the new version says of the job", async () => {
    const before = makeWorker();
    await before.scheduleRepeatable(name, EVERY_SECOND, {});
    await before.close();
    drivers = [];
    await delay(1_200);

    const after = makeWorker({}, undefined, { attempts: 5, backoffMs: 1 });
    await after.scheduleRepeatable(name, EVERY_SECOND, {});

    expect((await schedulerOf(name))?.template?.opts?.attempts).toBe(5);
  });

  it("takes over a pattern that changed, also when a run of the old one was due", async () => {
    const before = makeWorker();
    await before.scheduleRepeatable(name, dailyIn(1_000), {});
    await before.close();
    drivers = [];
    await delay(1_200);

    const pattern = dailyIn(3_600_000);
    await makeWorker().scheduleRepeatable(name, pattern, {});

    expect((await schedulerOf(name))?.pattern).toBe(pattern);
  });

  it("says once that a run is late, when the one before it never ends", async () => {
    let end = (): void => undefined;
    const hangs = new Promise<void>((resolve) => {
      end = resolve;
    });
    const driver = makeWorker({ checkEveryMs: 100, lateAfterMs: 500 }, () => hangs);
    await driver.scheduleRepeatable(name, EVERY_SECOND, {});
    driver.start();

    try {
      await vi.waitFor(() => expect(eventsNamed("job.schedule_late")).toHaveLength(1), 3_500);
      await delay(500);
      expect(eventsNamed("job.schedule_late")).toHaveLength(1);
    } finally {
      end(); // a driver closes only once its job has ended
    }
  });
});
