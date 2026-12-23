import { Checkbox } from "@ampm/ui";

import type { TaskTickState } from "./use-task-ticks";

export interface TaskTickProps {
  readonly taskId: string;
  readonly title: string;
  readonly tick: TaskTickState;
}

/**
 * The box that marks a task as done, beside the row that names it; dimmed where it is not this person's to
 * tick, with the reason spoken.
 *
 *   <TaskTick taskId={task.id} title={task.title} tick={tickOf(task)} />
 */
export function TaskTick({ taskId, title, tick: { isTicked, onTick, why } }: TaskTickProps) {
  return (
    <Checkbox
      hideLabel
      label={`Done: ${title}`}
      description={why}
      checked={isTicked}
      disabled={!onTick && !isTicked}
      onCheckedChange={() => onTick?.()}
      testID={`task-${taskId}-tick`}
    />
  );
}
