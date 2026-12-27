import { Injectable } from "@nestjs/common";
import type { AppPlatform, UpdateJobKind } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

/** The one server there is; a second one would be another row. */
const SERVER = "production";
const HISTORY = 15;

const JOB = {
  id: true,
  kind: true,
  status: true,
  step: true,
  commit: true,
  message: true,
  platform: true,
  problem: true,
  log: true,
  createdAt: true,
  startedAt: true,
  finishedAt: true,
  requester: { select: { name: true } },
} as const satisfies Prisma.UpdateJobSelect;

export type UpdateJobRow = Prisma.UpdateJobGetPayload<{ select: typeof JOB }>;

export interface NewUpdateJob {
  readonly kind: UpdateJobKind;
  readonly commit: string;
  readonly message: string | null;
  readonly platform: AppPlatform | null;
  readonly requestedBy: string;
}

export const LAPSED = "The server didn’t pick this up in time, so it was dropped. Ask again";

/**
 * What was asked of the server's helper and what it found (D-437): `update_jobs` and `server_reports`. The helper reads and
 * writes the same rows with SQL of its own (deploy/update_helper/db.py): a change here is a change there.
 */
@Injectable()
export class UpdatesRepository {
  constructor(private readonly prisma: PrismaService) {}

  report() {
    return this.prisma.serverReport.findUnique({
      where: { serverKey: SERVER },
      select: { reportJson: true, reportedAt: true, seenAt: true },
    });
  }

  /** The newest first. */
  jobs(): Promise<UpdateJobRow[]> {
    return this.prisma.updateJob.findMany({
      select: JOB,
      orderBy: { createdAt: "desc" },
      take: HISTORY,
    });
  }

  async askForReport(at: Date): Promise<void> {
    await this.prisma.serverReport.upsert({
      where: { serverKey: SERVER },
      create: { serverKey: SERVER, askedAt: at },
      update: { askedAt: at },
    });
  }

  /** Answers null when another one waits or runs: the database holds it to one at a time. */
  async ask(job: NewUpdateJob, tx: Tx): Promise<{ readonly id: string } | null> {
    const [made] = await tx.updateJob.createManyAndReturn({
      data: [job],
      skipDuplicates: true,
      select: { id: true },
    });
    return made ?? null;
  }

  /** Drops what nobody picked up, so that it doesn't start by surprise once the helper is back. */
  async lapse(askedBefore: Date, now: Date): Promise<void> {
    await this.prisma.updateJob.updateMany({
      where: { status: "waiting", createdAt: { lt: askedBefore } },
      data: { status: "failed", problem: LAPSED, finishedAt: now },
    });
  }
}
