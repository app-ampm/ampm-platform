import { createMemoryLogger } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { InlineJobDriver } from "./inline.driver.js";
import { JobQueue } from "./job-queue.js";
import { defineJob } from "./job.types.js";

const greet = defineJob("test.greet", z.object({ name: z.string().min(2) }));

function queue(): JobQueue {
  const { logger } = createMemoryLogger();
  return new JobQueue(new InlineJobDriver(logger));
}

describe("JobQueue", () => {
  it("validates the payload and runs the registered handler", async () => {
    const jobs = queue();
    const seen: string[] = [];
    jobs.register(greet, async (payload) => {
      seen.push(payload.name);
    });
    await jobs.enqueue(greet, { name: "Asha" });
    expect(seen).toEqual(["Asha"]);
  });

  it("rejects a payload that does not match the job's schema", async () => {
    const jobs = queue();
    jobs.register(greet, async () => undefined);
    // Type-valid but schema-invalid (min length 2), so the contract is enforced at runtime.
    await expect(jobs.enqueue(greet, { name: "a" })).rejects.toThrow();
  });

  it("starts the driver's workers once every module has started, and not before", () => {
    const driver = new InlineJobDriver(createMemoryLogger().logger);
    const start = vi.spyOn(driver, "start");
    const jobs = new JobQueue(driver);
    jobs.register(greet, async () => undefined);
    expect(start).not.toHaveBeenCalled();
    jobs.onApplicationBootstrap();
    expect(start).toHaveBeenCalledOnce();
  });

  it("closes the driver (its workers, queues and Redis connection) when the application shuts down", async () => {
    const driver = new InlineJobDriver(createMemoryLogger().logger);
    const close = vi.spyOn(driver, "close");
    const jobs = new JobQueue(driver);
    await jobs.onApplicationShutdown();
    expect(close).toHaveBeenCalledOnce();
  });
});
