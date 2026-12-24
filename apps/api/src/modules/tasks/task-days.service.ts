import { Injectable } from "@nestjs/common";
import type { CalendarEntry } from "@ampm/core";

import type { CalendarAsk } from "../../calendar/calendar-ask.js";
import { clockTime, isoDay } from "../../db/stored-times.js";
import type { Principal } from "../../policy/principal.types.js";
import { taskScope } from "./task-scope.js";
import { TasksRepository } from "./tasks.repository.js";

/**
 * The days tasks are due by, on the team's calendar (TW-02, D-341): those still to be done that this person reads,
 * on the weddings asked about or on none.
 */
@Injectable()
export class TaskDays {
  constructor(private readonly tasks: TasksRepository) {}

  async on(principal: Principal, ask: CalendarAsk): Promise<CalendarEntry[]> {
    const rows = await this.tasks.dueBetween(taskScope(principal), [...ask.weddings.keys()], ask);
    const reader = principal.type === "system" ? null : principal.userId;
    return rows.map(({ id, title, projectId, ownerUserId, owner, dueDate, dueTime }) => ({
      kind: "task" as const,
      id,
      day: isoDay(dueDate),
      time: dueTime && clockTime(dueTime),
      title,
      owner: owner.name,
      isMine: ownerUserId === reader,
      wedding: (projectId !== null && ask.weddings.get(projectId)) || null,
    }));
  }
}
