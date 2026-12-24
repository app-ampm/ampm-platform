import type { TaskCounts, TaskSummary, TaskWhen } from "@ampm/core";
import { Columns, Stack, useLayoutAt } from "@ampm/ui";

import { TaskGroup } from "./task-group";
import { groupByDay, type TaskGroup as DayGroup } from "./task-groups";
import { WHEN_TITLES } from "./tasks.format";

/** Admin-Tasks: what is pressing at the left, what is coming at the right. */
const NOW_SIDE: readonly TaskWhen[] = ["late", "today", "undated"];
const PRESSING: readonly TaskWhen[] = ["late", "today", "week"];

export interface TasksByDayProps {
  readonly tasks: readonly TaskSummary[];
  /** How many each heading has in all; undefined while searching, when only what matches is counted. */
  readonly counts: TaskCounts | undefined;
  readonly showsOwner: boolean;
}

/**
 * The open tasks under the days they are due by (Admin-Tasks, Team-Tasks), one with no day apart.
 *
 *   <TasksByDay tasks={tasks.items} counts={overview.counts} showsOwner={who === "everyone"} />
 */
export function TasksByDay({ tasks, counts, showsOwner }: TasksByDayProps) {
  const isWide = useLayoutAt("lg");
  const groups = groupByDay(tasks, new Date());
  const side = (shown: readonly DayGroup[]) =>
    shown.length === 0 ? null : (
      <Stack gap={4.5}>
        {shown.map(({ when, tasks: due }) => (
          <TaskGroup
            key={when}
            title={WHEN_TITLES[when]}
            count={counts ? counts[when] : due.length}
            isPressing={PRESSING.includes(when)}
            tasks={due}
            showsOwner={showsOwner}
            testID={`tasks-${when}`}
          />
        ))}
      </Stack>
    );
  // One under the other, the days run in order and those with none come last.
  if (!isWide) return side(groups);
  const now = groups.filter(({ when }) => NOW_SIDE.includes(when));
  const next = groups.filter(({ when }) => !NOW_SIDE.includes(when));
  const isBoth = now.length > 0 && next.length > 0;
  return (
    <Columns ratios={isBoth ? [1.3, 1] : [1]} gap={4.5} align="start">
      {side(now)}
      {side(next)}
    </Columns>
  );
}
