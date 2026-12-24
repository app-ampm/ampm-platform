import { Injectable } from "@nestjs/common";
import type { LateTasks } from "@ampm/core";

import { isoDay } from "../../db/stored-times.js";
import type { Principal } from "../../policy/principal.types.js";
import { taskScope } from "./task-scope.js";
import { TasksRepository } from "./tasks.repository.js";

/**
 * The late tasks of some weddings (AC-29.4, D-340), of those this person may read: how many each wedding has, and
 * the one that has waited longest. A wedding with none is not in the answer.
 */
@Injectable()
export class LateTaskReads {
  constructor(private readonly tasks: TasksRepository) {}

  async on(
    principal: Principal,
    projectIds: readonly string[],
    now: Date,
  ): Promise<ReadonlyMap<string, LateTasks>> {
    const rows = await this.tasks.late(taskScope(principal), projectIds, now);
    const late = new Map<string, LateTasks>();
    for (const { projectId, id, title, dueDate } of rows) {
      const found = late.get(projectId);
      const oldest = found?.oldest ?? { id, title, dueDate: isoDay(dueDate) };
      late.set(projectId, { count: (found?.count ?? 0) + 1, oldest });
    }
    return late;
  }
}
