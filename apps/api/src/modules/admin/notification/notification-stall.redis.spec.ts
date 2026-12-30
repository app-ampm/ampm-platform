import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

import { createMemoryLogger } from "@ampm/core";
import { Queue } from "bullmq";
import { Redis } from "ioredis";
import { describe, expect, it, vi } from "vitest";

import { BullMqJobDriver } from "../../../jobs/bullmq.driver.js";
import { sendNotificationJob } from "./notification-sender.service.js";

const REDIS_URL = process.env.REDIS_URL;

/** One email that hangs must not hold up the sign-in code behind it (D-453); it needs a real Redis. */
describe.skipIf(!REDIS_URL)("The queue of messages", () => {
  it("sends the next ones while one waits for a mail server that doesn't answer", async () => {
    const driver = new BullMqJobDriver(REDIS_URL as string, createMemoryLogger().logger, true);
    const connection = new Redis(REDIS_URL as string, { maxRetriesPerRequest: null });
    const name = `test.stall.${randomUUID()}`;
    const queue = new Queue(name, { connection });
    const letGo = new AbortController();
    const sent: unknown[] = [];
    try {
      driver.register(name, sendNotificationJob.policy, async (payload) => {
        const { message } = payload as { readonly message: string };
        if (message === "stuck") await delay(30_000, null, letGo).catch(() => undefined);
        sent.push(message);
      });
      driver.start();
      for (const message of ["stuck", "code", "invitation"]) {
        await driver.enqueue(name, { message }, { idempotencyKey: message });
      }
      await vi.waitFor(() => expect(sent.toSorted()).toEqual(["code", "invitation"]), 5_000);
    } finally {
      letGo.abort();
      await driver.close();
      await queue.obliterate({ force: true });
      await queue.close();
      await connection.quit();
    }
  });
});
