import { Injectable } from "@nestjs/common";

import { RequestLog } from "../../common/request-log/request-log.js";
import { JobQueue } from "../../jobs/job-queue.js";
import { LiveWeddings } from "../projects/live-weddings.service.js";
import { exposition, type MetricFamily } from "./metrics.format.js";
import { MetricsRepository } from "./metrics.repository.js";
import { ProcessFigures } from "./process-figures.js";

/** What the alert rules look back; the names of the two metrics say it. */
const RECENTLY_MS = 15 * 60 * 1000;

const counter = (name: string, help: string, value: number): MetricFamily => ({
  name,
  type: "counter",
  help,
  value,
});
const gauge = (name: string, help: string, value: number): MetricFamily => ({
  name,
  type: "gauge",
  help,
  value,
});

/**
 * The API's metrics for Prometheus (D-247). The failed jobs and webhooks are read from the tables the
 * jobs and webhooks write, so they count the worker's runs too and survive a restart. One number each, with no labels: the alerts watch growth, which Prometheus cannot see for a
 * label's first failure, and a payment's job name holds its event's id. The tables say which one failed.
 *
 * `ampm_wedding_live` is 1 while one of AMPM's weddings is live, which wakes the wedding-day rules (D-431).
 *
 * The requests, the queues and the process are this API's own since it started (D-471). Which route is slow is in the
 * log, a line for each request (RequestLog), which `deploy/slow-routes.py` reads.
 */
@Injectable()
export class MetricsService {
  constructor(
    private readonly repository: MetricsRepository,
    private readonly weddings: LiveWeddings,
    private readonly requests: RequestLog,
    private readonly jobs: JobQueue,
    private readonly process: ProcessFigures,
  ) {}

  async render(): Promise<string> {
    const since = new Date(Date.now() - RECENTLY_MS);
    const [jobs, webhooks, isWeddingLive, queues] = await Promise.all([
      this.repository.failedJobs(since),
      this.repository.failedWebhooks(since),
      this.weddings.isAny(),
      this.queues(),
    ]);
    return exposition([
      gauge(
        "ampm_jobs_failed_15m",
        "Background job runs that failed in the last 15 minutes (job_runs).",
        jobs,
      ),
      gauge(
        "ampm_webhook_failures_15m",
        "Incoming webhook events that failed to process in the last 15 minutes (webhook_events).",
        webhooks,
      ),
      gauge(
        "ampm_wedding_live",
        "1 while one of AMPM's weddings is live, 0 otherwise (wedding_projects).",
        isWeddingLive ? 1 : 0,
      ),
      ...this.answered(),
      ...queues,
      ...this.process.read(),
    ]);
  }

  private answered(): MetricFamily[] {
    const { answered, failed, seconds } = this.requests.figures();
    return [
      counter("ampm_http_requests_total", "Requests answered, but for the health check.", answered),
      counter("ampm_http_request_failures_total", "Requests answered 500 or above.", failed),
      counter(
        "ampm_http_request_seconds_total",
        "How long all of them took together, in seconds.",
        seconds,
      ),
    ];
  }

  /** None while Redis does not answer: a zero would say that nothing waits. */
  private async queues(): Promise<MetricFamily[]> {
    const depth = await this.jobs.depth();
    if (!depth) return [];
    return [
      gauge("ampm_jobs_waiting", "Jobs waiting for a worker, over all queues.", depth.waiting),
      gauge("ampm_jobs_running", "Jobs a worker is at, over all queues.", depth.running),
    ];
  }
}
