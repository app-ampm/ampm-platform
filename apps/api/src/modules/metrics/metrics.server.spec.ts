import { afterEach, describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../../common/logger.service.js";
import type { RequestLog } from "../../common/request-log/request-log.js";
import type { Env } from "../../env.js";
import type { JobQueue } from "../../jobs/job-queue.js";
import type { JobsDepth } from "../../jobs/job.types.js";
import type { LiveWeddings } from "../projects/live-weddings.service.js";
import type { MetricsRepository } from "./metrics.repository.js";
import { MetricsServer } from "./metrics.server.js";
import { MetricsService } from "./metrics.service.js";
import { ProcessFigures } from "./process-figures.js";

const logger = { info: vi.fn(), warn: vi.fn() } as unknown as AppLogger;

/** A server reading `counts`, on any free port (or none), as the API process or the worker. */
async function serve(
  env: Partial<Env>,
  repository: Partial<MetricsRepository> = {},
  {
    isWeddingLive = false,
    depth = null,
  }: { isWeddingLive?: boolean; depth?: JobsDepth | null } = {},
) {
  const metrics = new MetricsService(
    {
      failedJobs: async () => 3,
      failedWebhooks: async () => 1,
      ...repository,
    } as MetricsRepository,
    { isAny: async () => isWeddingLive } as LiveWeddings,
    { figures: () => ({ answered: 40, failed: 2, seconds: 6.5 }) } as RequestLog,
    { depth: async () => depth } as JobQueue,
    new ProcessFigures(),
  );
  const server = new MetricsServer(metrics, logger, { JOB_WORKER: false, ...env } as Env);
  await server.onApplicationBootstrap();
  servers.push(server);
  const port = server.address();
  const get = (path: string, init?: RequestInit) => fetch(`http://127.0.0.1:${port}${path}`, init);
  return { port, get };
}

const servers: MetricsServer[] = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.onApplicationShutdown()));
});

describe("MetricsServer (D-247)", () => {
  it("answers Prometheus's text format, with the failed jobs and webhook events", async () => {
    const { get } = await serve({ METRICS_PORT: 0 });
    const response = await get("/metrics");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/plain; version=0.0.4");
    const body = await response.text();
    expect(body.split("# HELP ampm_http_requests_total")[0]).toBe(
      [
        "# HELP ampm_jobs_failed_15m Background job runs that failed in the last 15 minutes (job_runs).",
        "# TYPE ampm_jobs_failed_15m gauge",
        "ampm_jobs_failed_15m 3",
        "# HELP ampm_webhook_failures_15m Incoming webhook events that failed to process in the last 15 minutes (webhook_events).",
        "# TYPE ampm_webhook_failures_15m gauge",
        "ampm_webhook_failures_15m 1",
        "# HELP ampm_wedding_live 1 while one of AMPM's weddings is live, 0 otherwise (wedding_projects).",
        "# TYPE ampm_wedding_live gauge",
        "ampm_wedding_live 0",
        "",
      ].join("\n"),
    );
  });

  it("says when a wedding is live, which wakes the wedding-day rules (D-431)", async () => {
    const { get } = await serve({ METRICS_PORT: 0 }, {}, { isWeddingLive: true });
    expect(await (await get("/metrics")).text()).toMatch(/^ampm_wedding_live 1$/m);
  });

  it("tells the requests, how much work waits, and how the process is doing (D-471)", async () => {
    const { get } = await serve({ METRICS_PORT: 0 }, {}, { depth: { waiting: 7, running: 1 } });
    const body = await (await get("/metrics")).text();
    const value = (name: string) => Number(new RegExp(`^${name} (.+)$`, "m").exec(body)?.[1]);
    expect(value("ampm_http_requests_total")).toBe(40);
    expect(value("ampm_http_request_failures_total")).toBe(2);
    expect(value("ampm_http_request_seconds_total")).toBe(6.5);
    expect(value("ampm_jobs_waiting")).toBe(7);
    expect(value("ampm_jobs_running")).toBe(1);
    expect(value("ampm_process_memory_bytes")).toBeGreaterThan(1_000_000);
    expect(value("ampm_process_heap_bytes")).toBeGreaterThan(1_000_000);
    expect(value("ampm_process_cpu_seconds_total")).toBeGreaterThan(0);
    expect(value("ampm_process_uptime_seconds")).toBeGreaterThan(0);
    expect(value("ampm_process_event_loop_delay_seconds")).toBeGreaterThanOrEqual(0);
  });

  it("leaves the queues out while Redis does not answer: a zero would say that nothing waits", async () => {
    const { get } = await serve({ METRICS_PORT: 0 });
    expect(await (await get("/metrics")).text()).not.toMatch(/ampm_jobs_(waiting|running)/);
  });

  it("answers nothing but GET /metrics", async () => {
    const { get } = await serve({ METRICS_PORT: 0 });
    expect((await get("/health")).status).toBe(404);
    expect((await get("/metrics", { method: "POST" })).status).toBe(404);
  });

  it("fails the scrape, not the API, when the database does not answer", async () => {
    const failedJobs = () => Promise.reject(new Error("no database"));
    const { get } = await serve({ METRICS_PORT: 0 }, { failedJobs });
    expect((await get("/metrics")).status).toBe(503);
    expect(logger.warn).toHaveBeenCalledWith("metrics.render_failed", expect.anything());
  });

  it("opens no port when none is set, nor in the worker", async () => {
    expect((await serve({ METRICS_PORT: undefined })).port).toBeNull();
    expect((await serve({ METRICS_PORT: 0, JOB_WORKER: true })).port).toBeNull();
  });
});
