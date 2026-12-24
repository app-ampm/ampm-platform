import { Injectable } from "@nestjs/common";

import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import {
  ReviewTasksRepository,
  type ReviewData,
  type ReviewRow,
} from "./review-tasks.repository.js";
import { TaskNotices } from "./task-notices.js";
import { TaskPeople } from "./task-people.service.js";

export type { ReviewData, ReviewRow } from "./review-tasks.repository.js";

/**
 * The tasks a large change of a wedding is given out as (AC-25.2, AC-29.2, D-327): what the module that finds
 * whom a change touches asks of this one. They are tasks like any other, but that nobody gave them out.
 */
@Injectable()
export class ReviewTasks {
  constructor(
    private readonly tasks: ReviewTasksRepository,
    private readonly people: TaskPeople,
    private readonly notices: TaskNotices,
    private readonly audit: AuditService,
  ) {}

  /** What the team has still to do for the wedding, or for one function of it, and who does each. */
  openWork(
    projectId: string,
    functionId: string | null,
    tx: Prisma.TransactionClient,
  ): Promise<{ readonly title: string; readonly ownerUserId: string }[]> {
    return this.tasks.openWork(projectId, functionId, tx);
  }

  /** Every look at these changes that still counts, by who has it. */
  of(changeIds: readonly string[]): Promise<ReviewRow[]> {
    return this.tasks.of(changeIds);
  }

  /** Of these people, those who can open a task of the wedding. */
  openers(projectId: string, userIds: readonly string[]): Promise<ReadonlySet<string>> {
    return this.people.openers(projectId, userIds);
  }

  async give(review: ReviewData, tx: Prisma.TransactionClient): Promise<ReviewRow> {
    const row = await this.tasks.create(review, tx);
    const { title, changeId, ownerUserId, steps } = review;
    const after = { title, changeId, ownerUserId, steps };
    await this.audit.record({ ...this.eventOf(row), action: "create", before: {}, after }, tx);
    return row;
  }

  /**
   * Calls off the looks at these changes that nobody has begun, and answers the changes no one had looked at:
   * those of them that nobody began, or finished.
   */
  async callOff(
    changeIds: readonly string[],
    tx: Prisma.TransactionClient,
  ): Promise<ReadonlySet<string>> {
    if (changeIds.length === 0) return new Set();
    await this.tasks.lock(changeIds, tx);
    const rows = await this.tasks.of(changeIds, tx);
    const waiting = rows.filter(
      ({ status, steps }) => status === "not_started" && steps.length === 0,
    );
    await this.tasks.cancel(
      waiting.map(({ id }) => id),
      tx,
    );
    for (const row of waiting) {
      const change = { before: { status: row.status }, after: { status: "cancelled" } };
      await this.audit.record({ ...this.eventOf(row), action: "update", ...change }, tx);
    }
    const begun = new Set(rows.filter((row) => !waiting.includes(row)).map((row) => row.changeId));
    return new Set(changeIds.filter((id) => !begun.has(id)));
  }

  /** Tells each of them, once it is saved; whoever made the change knows of it. */
  async tell(rows: readonly ReviewRow[], changedByUserId: string): Promise<void> {
    for (const row of rows) await this.notices.given(row, row.ownerUserId, changedByUserId);
  }

  private eventOf({ id, projectId }: ReviewRow) {
    return { entityType: "task", entityId: id, projectId: projectId ?? undefined } as const;
  }
}
