import type { NestExpressApplication } from "@nestjs/platform-express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { MetricsService } from "../src/modules/metrics/metrics.service.js";
import { startApi } from "./start-api.js";

const JOB = "e2e.metrics.job";
const PROVIDER = "e2e-metrics";

/** The counters the alert rules read, from the real tables: only failures count. */
describe("The metrics Prometheus reads (e2e, D-247)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  /** The two totals as Prometheus would read them now. */
  async function totals(): Promise<{ jobs: number; webhooks: number }> {
    const body = await app.get(MetricsService).render();
    const read = (name: string) => Number(new RegExp(`^${name} (\\d+)$`, "m").exec(body)?.[1]);
    return {
      jobs: read("ampm_jobs_failed_total"),
      webhooks: read("ampm_webhook_failures_total"),
    };
  }

  beforeAll(async () => {
    ({ app } = await startApi());
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.jobRun.deleteMany({ where: { jobName: JOB } });
    await prisma.webhookEvent.deleteMany({ where: { provider: PROVIDER } });
    await app.close();
  });

  it("counts the failed runs and events, and leaves out the rest", async () => {
    const before = await totals();
    const run = (status: "failed" | "succeeded", key: string) => ({
      jobName: JOB,
      idempotencyKey: `${JOB}:${key}`,
      status,
      startedAt: new Date(),
    });
    await prisma.jobRun.createMany({
      data: [run("failed", "1"), run("failed", "2"), run("succeeded", "3")],
    });
    const event = (status: "failed" | "processed") => ({
      provider: PROVIDER,
      eventId: `${PROVIDER}-${status}`,
      eventType: "test",
      payload: {},
      status,
    });
    await prisma.webhookEvent.createMany({ data: [event("failed"), event("processed")] });
    expect(await totals()).toEqual({ jobs: before.jobs + 2, webhooks: before.webhooks + 1 });
  });
});
