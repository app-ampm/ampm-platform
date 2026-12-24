import { TASK_WHENS, taskWhen, type TaskSummary, type TaskWhen } from "@ampm/core";

export interface TaskGroup {
  readonly when: TaskWhen;
  readonly tasks: readonly TaskSummary[];
}

/**
 * The open tasks under the days they are due by, in the order the server gives them; a group with none is
 * left out.
 *
 * @example
 * groupByDay(tasks, new Date()).map(({ when }) => when); // ["late", "week"]
 */
export function groupByDay(tasks: readonly TaskSummary[], now: Date): readonly TaskGroup[] {
  return TASK_WHENS.map((when) => ({
    when,
    tasks: tasks.filter(({ dueDate }) => taskWhen(dueDate, now) === when),
  })).filter((group) => group.tasks.length > 0);
}
