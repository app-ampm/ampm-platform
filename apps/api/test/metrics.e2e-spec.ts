import type { NestExpressApplication } from "@nestjs/platform-express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import type { Prisma } from "../src/generated/prisma/client.js";
import { MetricsService } from "../src/modules/metrics/metrics.service.js";
import { startApi } from "./start-api.js";

const JOB = "e2e.metrics.job";
const PROVIDER = "e2e-metrics";

/** The counts the alert rules read, from the real tables: only failures count, and only the latest. */
describe("The metrics Prometheus reads (e2e, D-247)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  /** The two counts as Prometheus would read them now. */
  async function totals(): Promise<{ jobs: number; webhooks: number }> {
    const body = await app.get(MetricsService).render();
    const read = (name: string) => Number(new RegExp(`^${name} (\\d+)$`, "m").exec(body)?.[1]);
    return {
      jobs: read("ampm_jobs_failed_15m"),
      webhooks: read("ampm_webhook_failures_15m"),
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

  it("says whether a wedding is live, and never a demo's (T-14, D-431)", async () => {
    const isLive = async () =>
      /^ampm_wedding_live (\d)$/m.exec(await app.get(MetricsService).render())?.[1];
    const wedding = await prisma.weddingProject.findFirstOrThrow({
      where: { isDemo: false, deletedAt: null },
      select: { id: true, status: true },
    });
    const { id } = wedding;
    const put = (data: Prisma.WeddingProjectUpdateInput) =>
      prisma.weddingProject.update({ where: { id }, data, select: { id: true } });
    // Another suite's wedding may be live beside this one, so only its own coming and going is asked.
    await put({ status: "live" });
    expect(await isLive()).toBe("1");
    await put({ isDemo: true });
    const others = await prisma.weddingProject.count({
      where: { status: "live", isDemo: false, deletedAt: null },
    });
    expect(await isLive()).toBe(others > 0 ? "1" : "0");
    await put({ isDemo: false, status: wedding.status });
  });

  it("counts the failed runs and events, and leaves out the rest", async () => {
    const before = await totals();
    const now = new Date();
    const earlier = new Date(now.getTime() - 16 * 60 * 1000);
    const run = (status: "failed" | "succeeded", key: string, finishedAt = now) => ({
      jobName: JOB,
      idempotencyKey: `${JOB}:${key}`,
      status,
      startedAt: finishedAt,
      finishedAt,
    });
    await prisma.jobRun.createMany({
      data: [
        run("failed", "1"),
        run("failed", "2"),
        run("succeeded", "3"),
        run("failed", "4", earlier),
      ],
    });
    const event = (status: "failed" | "processed", processedAt = now) => ({
      provider: PROVIDER,
      eventId: `${PROVIDER}-${status}-${processedAt.getTime()}`,
      eventType: "test",
      payload: {},
      status,
      processedAt,
    });
    await prisma.webhookEvent.createMany({
      data: [event("failed"), event("processed"), event("failed", earlier)],
    });
    expect(await totals()).toEqual({ jobs: before.jobs + 2, webhooks: before.webhooks + 1 });
  });
});
