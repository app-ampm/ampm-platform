import { Checkbox } from "@ampm/ui";

import type { TaskTickState } from "./use-task-ticks";

export interface TaskTickProps {
  readonly taskId: string;
  readonly title: string;
  readonly tick: TaskTickState;
  /** Its square stands in line with the list's own edge; its 44 reach past it. */
  readonly isAtEdge?: boolean | undefined;
}

/**
 * The box that marks a task as done, beside the row that names it; dimmed where it is not this person's to
 * tick, with the reason spoken.
 *
 *   <TaskTick taskId={task.id} title={task.title} tick={tickOf(task)} />
 */
export function TaskTick({ taskId, title, tick, isAtEdge = false }: TaskTickProps) {
  const { isTicked, onTick, why } = tick;
  return (
    <Checkbox
      hideLabel
      label={`Done: ${title}`}
      description={why}
      checked={isTicked}
      disabled={!onTick && !isTicked}
      onCheckedChange={() => onTick?.()}
      {...(isAtEdge ? { className: "-ml-2.5 shrink-0" } : {})}
      testID={`task-${taskId}-tick`}
    />
  );
}
