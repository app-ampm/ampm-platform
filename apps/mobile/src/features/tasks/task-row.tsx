import { formatShortDay, type TaskSummary } from "@ampm/core";
import { Avatar, ListItem, Row, Text, type PageLink } from "@ampm/ui";

import { TaskMarks } from "./task-marks";
import { TaskTick } from "./task-tick";
import { dueWords, taskFor, taskMarkers, taskSpoken } from "./tasks.format";
import type { TaskTickState } from "./use-task-ticks";

export interface TaskRowProps {
  readonly task: TaskSummary;
  readonly tick: TaskTickState;
  /** Opens its page. */
  readonly link: PageLink;
  readonly now: Date;
  /** Whether to say whose it is; a list of the reader's own leaves it out. */
  readonly showsOwner: boolean;
  /** On the wedding's own page, where only its function need be said. */
  readonly isOnItsWedding?: boolean | undefined;
}

/** When it is due, in gold once that has passed; when it closed for one that has. */
function Due({ task, now }: Pick<TaskRowProps, "task" | "now">) {
  const { closedAt, dueDate } = task;
  const words = closedAt ? formatShortDay(closedAt, now) : dueWords(task, now);
  if (!words) return null;
  const isLate = closedAt === null && dueDate !== null && words.startsWith("Due ");
  return (
    <Text
      weight="semibold"
      tone={isLate ? "alert" : "muted"}
      className="shrink-0 text-md tabular-nums"
    >
      {words}
    </Text>
  );
}

/**
 * A task as a line of another page, the team's home or its wedding's (AHomeTeam, AWed): the tick, the words, the day and
 * who does it. The tasks' own page has `TaskLine`.
 *
 *   <TaskRow task={task} tick={tickOf(task)} link={link(taskHref(task.id))} now={now} showsOwner={false} />
 */
export function TaskRow(props: TaskRowProps) {
  const { task, tick, link, now, showsOwner, isOnItsWedding = false } = props;
  return (
    <Row gap={1} className="border-t border-subtle" testID={`task-${task.id}`}>
      <TaskTick taskId={task.id} title={task.title} tick={tick} />
      <ListItem
        tone="plain"
        title={task.title}
        titleLines={3}
        subtitle={isOnItsWedding ? task.function?.name : taskFor(task)}
        trailing={
          <Row gap={3.5}>
            <Due task={task} now={now} />
            {showsOwner ? <Avatar name={task.owner.name} size="sm" tone="highlight" /> : null}
          </Row>
        }
        footer={taskMarkers(task).length > 0 ? <TaskMarks task={task} /> : undefined}
        accessibilityLabel={taskSpoken(task, now)}
        className="min-w-0 flex-1 border-t-0"
        testID={`task-${task.id}-open`}
        {...link}
      />
    </Row>
  );
}
