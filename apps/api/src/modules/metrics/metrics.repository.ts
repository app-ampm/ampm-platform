import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";

/**
 * The counts the metrics read from AMPM's own tables (D-247). `failed` is a final status in both (a
 * retry writes a new run; a redelivered webhook event is not processed again), so the counts only grow,
 * as a Prometheus counter must.
 */
@Injectable()
export class MetricsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Background job runs that failed. */
  failedJobs(): Promise<number> {
    return this.prisma.jobRun.count({ where: { status: "failed" } });
  }

  /** Incoming webhook events (payments, email delivery) that failed to process. */
  failedWebhooks(): Promise<number> {
    return this.prisma.webhookEvent.count({ where: { status: "failed" } });
  }
}
