import { afterEach, describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../../common/logger.service.js";
import type { Env } from "../../env.js";
import type { MetricsRepository } from "./metrics.repository.js";
import { MetricsServer } from "./metrics.server.js";
import { MetricsService } from "./metrics.service.js";

const logger = { info: vi.fn(), warn: vi.fn() } as unknown as AppLogger;

/** A server reading `counts`, on any free port (or none), as the API process or the worker. */
async function serve(env: Partial<Env>, repository: Partial<MetricsRepository> = {}) {
  const metrics = new MetricsService({
    failedJobs: async () => 3,
    failedWebhooks: async () => 1,
    ...repository,
  } as MetricsRepository);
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
    expect(body).toBe(
      [
        "# HELP ampm_jobs_failed_total Background job runs that failed (job_runs).",
        "# TYPE ampm_jobs_failed_total counter",
        "ampm_jobs_failed_total 3",
        "# HELP ampm_webhook_failures_total Incoming webhook events that failed to process (webhook_events).",
        "# TYPE ampm_webhook_failures_total counter",
        "ampm_webhook_failures_total 1",
        "",
      ].join("\n"),
    );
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
