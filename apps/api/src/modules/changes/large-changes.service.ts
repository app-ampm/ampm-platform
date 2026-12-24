import { Injectable } from "@nestjs/common";
import { weddingChangeFacts, type LargeChangesPolicy, type WeddingChangeFacts } from "@ampm/core";
import { z } from "zod";

import { AppLogger } from "../../common/logger.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { JobQueue } from "../../jobs/job-queue.js";
import { defineJob } from "../../jobs/job.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import {
  WeddingChangesRepository,
  type ChangeRow,
  type NotedChange,
} from "./wedding-changes.repository.js";

/** Gives out the tasks of one large change; `ChangeReviews`, which stands on what is affected, runs it. */
export const reviewChangeJob = defineJob(
  "weddings.review_change",
  z.object({ changeId: z.uuid() }),
);

/** What a stored change says. */
export const factsOf = ({ factsJson }: Pick<ChangeRow, "factsJson">): WeddingChangeFacts =>
  weddingChangeFacts.parse(factsJson);

type Facts<Kind extends WeddingChangeFacts["kind"]> = Extract<WeddingChangeFacts, { kind: Kind }>;

/** Another place for the wedding, or for one of its functions. */
interface PlaceChange extends NotedChange {
  readonly facts: Facts<"main_hotel" | "function_venue">;
}

/**
 * Where a module says that it made a large change of a wedding (AC-25.2, AC-29.2, D-327): a new date or place, or
 * money beyond `weddings.large_changes`. It is noted in the transaction of the change, so there is never one
 * without the other, and `announce` after that commits has a job find the people it touches. The module that
 * notes one knows nothing of them.
 *
 * @example
 * await this.changes.note({ projectId, facts, changedByUserId: actorId }, tx);
 * // once the transaction has committed
 * await this.changes.announce(projectId);
 */
@Injectable()
export class LargeChanges {
  constructor(
    private readonly changes: WeddingChangesRepository,
    private readonly config: ConfigService,
    private readonly jobs: JobQueue,
    private readonly logger: AppLogger,
  ) {}

  limits(): Promise<LargeChangesPolicy> {
    return this.config.get("weddings.large_changes");
  }

  async note(change: NotedChange, tx: Prisma.TransactionClient): Promise<void> {
    await this.changes.create(change, tx);
  }

  /**
   * The same for where something is: the first place anybody gives is a decision and not a change, unless an
   * earlier one was given up, which people were told of.
   */
  async notePlace(change: PlaceChange, tx: Prisma.TransactionClient): Promise<void> {
    const { before, after } = change.facts;
    if (before?.id === after?.id) return;
    if (before === null && !(await this.changes.isKnown(change, tx))) return;
    await this.note(change, tx);
  }

  /** Has the tasks of what was noted given out. A queue that is down never undoes the change: a sweep does it later. */
  async announce(projectId: string): Promise<void> {
    try {
      for (const changeId of await this.changes.toGiveOut(projectId)) {
        const idempotencyKey = `${reviewChangeJob.name}.${changeId}`;
        await this.jobs.enqueue(reviewChangeJob, { changeId }, { idempotencyKey });
      }
    } catch (error) {
      this.logger.warn("weddings.change_not_announced", { projectId, error: String(error) });
    }
  }
}
