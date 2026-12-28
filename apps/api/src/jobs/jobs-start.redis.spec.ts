import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

import {
  Injectable,
  Module,
  type OnApplicationBootstrap,
  type OnModuleInit,
  type Type,
} from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { Queue } from "bullmq";
import { Redis } from "ioredis";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { PlatformModule } from "../common/platform.module.js";
import { ENV, type Env } from "../env.js";
import { JobQueue } from "./job-queue.js";
import { defineJob, type JobDefinition } from "./job.types.js";
import { JobsModule } from "./jobs.module.js";

const REDIS_URL = process.env["REDIS_URL"];

const payload = z.object({ id: z.string() });
type Payload = z.infer<typeof payload>;

/** What happened, in order: which module had started, and which job ran. */
let happened: string[] = [];
let sendJob: JobDefinition<Payload>;
let lateJob: JobDefinition<Payload>;

/** The notification module's part: its job is registered early, since other modules stand on it. */
@Injectable()
class Sender implements OnModuleInit {
  constructor(private readonly jobs: JobQueue) {}

  onModuleInit(): void {
    this.jobs.register(sendJob, async ({ id }) => {
      happened.push(`sent ${id}`);
    });
    happened.push("the sender started");
  }
}

@Module({ providers: [Sender], exports: [Sender] })
class SenderModule {}

/** A module that stands on the sender and takes its time to start, as one that asks Redis or the database does. */
@Injectable()
class Gate implements OnModuleInit {
  async onModuleInit(): Promise<void> {
    await delay(500);
    happened.push("the gate started");
  }
}

@Module({ imports: [SenderModule], providers: [Gate] })
class GateModule {}

/** Registers its job once every module has started, as the WhatsApp delivery reports do (D-439). */
@Injectable()
class LateComer implements OnApplicationBootstrap {
  constructor(private readonly jobs: JobQueue) {}

  onApplicationBootstrap(): void {
    this.jobs.register(lateJob, async ({ id }) => {
      happened.push(`late ${id}`);
    });
  }
}

@Module({ imports: [GateModule], providers: [LateComer] })
class LateComerModule {}

/**
 * When the worker takes its first job. A restart finds jobs waiting, and a module may have more to say about another's
 * job (a send gate, a follower), so none may run before every module has started. It needs a real Redis, as
 * `bullmq.driver.redis.spec.ts` does.
 */
describe.skipIf(!REDIS_URL)("The start of the jobs against Redis", () => {
  let connection: Redis;
  let queues: Queue[] = [];
  let app: TestingModule | undefined;

  /** The queue of a job, to fill it before the application starts and to look at it afterwards. */
  function queueOf(job: JobDefinition<Payload>): Queue {
    const queue = new Queue(job.name, { connection });
    queues.push(queue);
    return queue;
  }

  async function start(root: Type, isWorker: boolean): Promise<void> {
    const env: Partial<Env> = { REDIS_URL, JOB_WORKER: isWorker, LOG_LEVEL: "error" };
    app = await Test.createTestingModule({ imports: [PlatformModule, JobsModule, root] })
      .overrideProvider(ENV)
      .useValue(env)
      .compile();
    await app.init();
  }

  beforeEach(() => {
    happened = [];
    sendJob = defineJob(`test.start.send.${randomUUID()}`, payload);
    lateJob = defineJob(`test.start.late.${randomUUID()}`, payload);
    connection = new Redis(REDIS_URL as string, { maxRetriesPerRequest: null });
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
    for (const queue of queues) {
      await queue.obliterate({ force: true });
      await queue.close();
    }
    queues = [];
    await connection.quit();
  });

  it("runs a job that waited for the worker only once the last module has started", async () => {
    await queueOf(sendJob).add(sendJob.name, { id: "1" });

    await start(GateModule, true);

    await vi.waitFor(() => expect(happened).toContain("sent 1"), 5_000);
    expect(happened).toEqual(["the sender started", "the gate started", "sent 1"]);
  });

  it("runs a job that a module registers after every module has started", async () => {
    await queueOf(lateJob).add(lateJob.name, { id: "1" });

    await start(LateComerModule, true);

    await vi.waitFor(() => expect(happened).toContain("late 1"), 5_000);
  });

  it("leaves the jobs to the worker in the API's own process", async () => {
    const queue = queueOf(sendJob);
    await queue.add(sendJob.name, { id: "1" });

    await start(GateModule, false);
    await delay(300);

    expect(happened).toEqual(["the sender started", "the gate started"]);
    expect(await queue.getWaitingCount()).toBe(1);
  });
});
