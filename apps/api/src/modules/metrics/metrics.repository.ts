import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";

interface Counted {
  readonly count: number;
}

/**
 * The counts the metrics read from AMPM's own tables (D-247): what failed since a moment, and not since ever, because old
 * rows are removed (D-472) and a total that shrinks reads as a new start. The status stands in the statement itself, so
 * that the database can take the index that holds the failures alone.
 */
@Injectable()
export class MetricsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Background job runs that failed. */
  async failedJobs(since: Date): Promise<number> {
    const [row] = await this.prisma.$queryRaw<Counted[]>`
      SELECT count(*)::int AS count FROM job_runs WHERE status = 'failed' AND finished_at >= ${since}`;
    return row?.count ?? 0;
  }

  /** Incoming webhook events (payments, email delivery) that failed to process. */
  async failedWebhooks(since: Date): Promise<number> {
    const [row] = await this.prisma.$queryRaw<Counted[]>`
      SELECT count(*)::int AS count FROM webhook_events WHERE status = 'failed' AND processed_at >= ${since}`;
    return row?.count ?? 0;
  }
}
