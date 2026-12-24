import { View } from "react-native";

import { formatShortDay, type TaskSummary } from "@ampm/core";
import {
  Avatar,
  Card,
  FunctionMark,
  ListItem,
  Row,
  StatusChip,
  Text,
  useLayoutAt,
  type PageLink,
} from "@ampm/ui";

import { functionLook } from "@/features/wedding-functions/function-look";

import { TaskTick } from "./task-tick";
import { dueWords, taskFor, taskMarkers, taskSpoken } from "./tasks.format";
import type { TaskTickState } from "./use-task-ticks";

export interface TaskLineProps {
  readonly task: TaskSummary;
  readonly tick: TaskTickState;
  /** Opens its page. */
  readonly link: PageLink;
  readonly now: Date;
  /** Whether to say whose it is; a list of the reader's own leaves it out. */
  readonly showsOwner: boolean;
  /**
   * In a column of the board by progress, a third of a desk wide: when it is due and who does it go under the
   * words, and how far along it is goes unsaid, being the column's heading.
   */
  readonly isInColumn?: boolean | undefined;
}

type PartProps = Pick<TaskLineProps, "task" | "now">;

/** When it is due, in the alert colour once that has passed; when it closed for one that has. */
function Due({ task, now }: PartProps) {
  const { closedAt, dueDate } = task;
  const words = closedAt ? formatShortDay(closedAt, now) : dueWords(task, now);
  if (!words) return null;
  const isLate = closedAt === null && dueDate !== null && words.startsWith("Due ");
  return (
    <Text
      weight={isLate ? "bold" : "semibold"}
      tone={isLate ? "alert" : "muted"}
      className="shrink-0 text-md tabular-nums"
    >
      {words}
    </Text>
  );
}

function Markers({ task }: Pick<TaskLineProps, "task">) {
  const markers = taskMarkers(task);
  if (markers.length === 0) return null;
  return (
    <>
      {markers.map(({ key, ...chip }) => (
        <StatusChip key={key} size="sm" {...chip} />
      ))}
    </>
  );
}

/** Which function it is for, with its name in the line beside it; the space is kept where there is none. */
function Mark({ task: { function: fn } }: Pick<TaskLineProps, "task">) {
  if (!fn) return <View className="w-6" />;
  return <FunctionMark of={functionLook({ key: fn.typeKey }).colour} />;
}

/** The line of a column: the tick, the words the whole width has room for, and the rest under them. */
function ColumnRow({ task, tick, link, now, showsOwner }: TaskLineProps) {
  const markers = taskMarkers(task).filter(({ key }) => key !== "status");
  return (
    <Row gap={1} className="border-t border-subtle" testID={`task-${task.id}`}>
      <TaskTick taskId={task.id} title={task.title} tick={tick} />
      <ListItem
        tone="plain"
        title={task.title}
        titleLines={3}
        subtitle={taskFor(task)}
        footer={
          <Row gap={2.5} wrap className="shrink">
            <Due task={task} now={now} />
            {showsOwner ? <Text className="text-md">{task.owner.name}</Text> : null}
            {markers.map(({ key, ...chip }) => (
              <StatusChip key={key} size="sm" {...chip} />
            ))}
          </Row>
        }
        accessibilityLabel={taskSpoken(task, now)}
        className="min-w-0 flex-1 border-t-0"
        testID={`task-${task.id}-open`}
        {...link}
      />
    </Row>
  );
}

export interface TaskRowProps extends TaskLineProps {
  /** Leaves the function's arch out, on a small card where the words need the room. */
  readonly isCompact?: boolean | undefined;
  /** On the wedding's own page, where only its function need be said. */
  readonly isOnItsWedding?: boolean | undefined;
}

/**
 * A task on a paper card: the tick, the function's arch, the words, the day and who does it.
 *
 *   <TaskRow task={task} tick={tickOf(task)} link={link(taskHref(task.id))} now={now} showsOwner={false} isCompact />
 */
export function TaskRow(props: TaskRowProps) {
  const { task, tick, link, now, showsOwner, isCompact = false, isOnItsWedding = false } = props;
  return (
    <Row gap={1} className="border-t border-subtle" testID={`task-${task.id}`}>
      <TaskTick taskId={task.id} title={task.title} tick={tick} />
      <ListItem
        tone="plain"
        title={task.title}
        titleLines={3}
        subtitle={isOnItsWedding ? task.function?.name : taskFor(task)}
        leading={isCompact ? undefined : <Mark task={task} />}
        trailing={
          <Row gap={3.5}>
            <Due task={task} now={now} />
            {showsOwner ? <Avatar name={task.owner.name} size="sm" tone="highlight" /> : null}
          </Row>
        }
        footer={taskMarkers(task).length > 0 ? <Markers task={task} /> : undefined}
        accessibilityLabel={taskSpoken(task, now)}
        className="min-w-0 flex-1 border-t-0"
        testID={`task-${task.id}-open`}
        {...link}
      />
    </Row>
  );
}

/** On a phone: a night card whose tick stands on the function's own colour (Team-Tasks). */
function TaskTile({ task, tick, link, now, showsOwner }: TaskLineProps) {
  const { function: fn } = task;
  return (
    <Card padding="none" className="flex-row rounded-lg" testID={`task-${task.id}`}>
      <Card
        tone={fn ? functionLook({ key: fn.typeKey }).tone : "flat"}
        padding="none"
        className="shrink-0 items-center justify-center rounded-none px-1.5"
      >
        <TaskTick taskId={task.id} title={task.title} tick={tick} />
      </Card>
      <ListItem
        tone="night"
        title={task.title}
        titleLines={3}
        subtitle={taskFor(task)}
        meta={showsOwner ? task.owner.name : undefined}
        trailing={<Due task={task} now={now} />}
        footer={taskMarkers(task).length > 0 ? <Markers task={task} /> : undefined}
        accessibilityLabel={taskSpoken(task, now)}
        className="min-w-0 flex-1 rounded-none"
        testID={`task-${task.id}-open`}
        {...link}
      />
    </Card>
  );
}

/**
 * One task of a list: a box to tick it in place, and the rest of the line opens its page.
 *
 *   <TaskLine task={task} tick={tickOf(task)} link={link(taskHref(task.id))} now={now} showsOwner />
 */
export function TaskLine(props: TaskLineProps) {
  const isDesk = useLayoutAt("md");
  const isInColumn = useLayoutAt("lg") && props.isInColumn === true;
  if (isInColumn) return <ColumnRow {...props} />;
  return isDesk ? <TaskRow {...props} /> : <TaskTile {...props} />;
}
