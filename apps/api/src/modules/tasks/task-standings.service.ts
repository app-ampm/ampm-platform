import { Injectable } from "@nestjs/common";
import { indiaDate } from "@ampm/core";

import { isoDay } from "../../db/stored-times.js";
import { TaskStandingsRepository } from "./task-standings.repository.js";
import { TasksRepository } from "./tasks.repository.js";

/** Where the tasks of one wedding stand; those that were dropped count nowhere. */
export interface TaskStanding {
  readonly open: number;
  /** Open ones whose day has passed. */
  readonly late: number;
  readonly done: number;
  /** The open one due soonest, today or later. */
  readonly next: { readonly title: string; readonly day: string } | null;
}

export const NO_TASKS: TaskStanding = { open: 0, late: 0, done: 0, next: null };

/**
 * Where the tasks of some weddings stand, for the report of how they are coming along (TW-83, D-342). The caller has
 * shown that it reaches those weddings by the report's own right, which these counts are part of. A wedding with no
 * task is not in the answer.
 */
@Injectable()
export class TaskStandings {
  constructor(
    private readonly tasks: TasksRepository,
    private readonly standings: TaskStandingsRepository,
  ) {}

  async on(projectIds: readonly string[], now: Date): Promise<ReadonlyMap<string, TaskStanding>> {
    const [due, done, next] = await Promise.all([
      this.tasks.dueCounts({ projectId: { in: [...projectIds] }, deletedAt: null }),
      this.standings.done(projectIds),
      this.standings.next(projectIds, now),
    ]);
    const today = indiaDate(now);
    const standings = new Map<string, TaskStanding>();
    const at = (projectId: string) => standings.get(projectId) ?? NO_TASKS;
    for (const { projectId, dueDate, count } of due) {
      if (projectId === null) continue;
      const { open, late, ...rest } = at(projectId);
      const isLate = dueDate !== null && dueDate < today;
      standings.set(projectId, { ...rest, open: open + count, late: late + (isLate ? count : 0) });
    }
    for (const [projectId, count] of done)
      standings.set(projectId, { ...at(projectId), done: count });
    for (const { projectId, title, dueDate } of next) {
      standings.set(projectId, { ...at(projectId), next: { title, day: isoDay(dueDate) } });
    }
    return standings;
  }
}
