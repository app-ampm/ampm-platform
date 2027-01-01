import type { TaskDetail } from "@ampm/core";
import { Button, useLayoutAt } from "@ampm/ui";

import { useTaskTicks } from "./use-task-ticks";

export interface TaskDoneButtonProps {
  readonly task: TaskDetail;
  /** The page asks for something else first, on ivory: this one is then not gold. */
  readonly isQuiet: boolean;
}

/**
 * Marks a task as done, or opens it again; nothing for a reader who may do neither. On a phone it is as wide as the
 * page, 56 tall.
 *
 *   <TaskDoneButton task={task} isQuiet={false} />
 */
export function TaskDoneButton({ task, isQuiet }: TaskDoneButtonProps) {
  const isPhone = !useLayoutAt("md");
  const { isTicked, onTick } = useTaskTicks()(task);
  const isDone = task.status === "completed";
  if (!onTick && !(isTicked && !isDone)) return null;
  return (
    <Button
      variant={isDone || isQuiet ? "secondary" : "primary"}
      size={isPhone ? "lg" : "md"}
      fullWidth={isPhone}
      loading={isTicked && !isDone}
      onPress={() => onTick?.()}
      testID="task-done"
    >
      {isDone ? "Open it again" : "Mark as done"}
    </Button>
  );
}
