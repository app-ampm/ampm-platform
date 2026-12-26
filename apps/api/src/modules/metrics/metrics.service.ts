import { Injectable } from "@nestjs/common";

import { LiveWeddings } from "../projects/live-weddings.service.js";
import { exposition, type MetricFamily } from "./metrics.format.js";
import { MetricsRepository } from "./metrics.repository.js";

const counter = (name: string, help: string, value: number): MetricFamily => ({
  name,
  type: "counter",
  help,
  value,
});

/**
 * The API's metrics for Prometheus (D-247): the counters the alert rules in `infra/monitoring/rules`
 * read, from the tables the jobs and webhooks write, so they count the worker's runs too and survive a
 * restart. One total each, with no labels: the alerts watch growth, which Prometheus cannot see for a
 * label's first failure, and a payment's job name holds its event's id. The tables say which one failed.
 *
 * `ampm_wedding_live` is 1 while one of AMPM's weddings is live, which wakes the wedding-day rules (D-431).
 */
@Injectable()
export class MetricsService {
  constructor(
    private readonly repository: MetricsRepository,
    private readonly weddings: LiveWeddings,
  ) {}

  async render(): Promise<string> {
    const [jobs, webhooks, isWeddingLive] = await Promise.all([
      this.repository.failedJobs(),
      this.repository.failedWebhooks(),
      this.weddings.isAny(),
    ]);
    return exposition([
      counter("ampm_jobs_failed_total", "Background job runs that failed (job_runs).", jobs),
      counter(
        "ampm_webhook_failures_total",
        "Incoming webhook events that failed to process (webhook_events).",
        webhooks,
      ),
      {
        name: "ampm_wedding_live",
        type: "gauge",
        help: "1 while one of AMPM's weddings is live, 0 otherwise (wedding_projects).",
        value: isWeddingLive ? 1 : 0,
      },
    ]);
  }
}
