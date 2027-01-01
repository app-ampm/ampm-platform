import { Pressable, View } from "react-native";

import type { TaskSummary } from "@ampm/core";
import {
  cn,
  focusRingStyles,
  pagePress,
  pressableRowStyles,
  Text,
  useLayoutAt,
  type PageLink,
} from "@ampm/ui";

import { TaskMarks } from "./task-marks";
import { TaskTick } from "./task-tick";
import { taskLine, taskSpoken } from "./tasks.format";
import type { TaskTickState } from "./use-task-ticks";

export interface TaskLineProps {
  readonly task: TaskSummary;
  readonly tick: TaskTickState;
  /** Opens its page. */
  readonly link: PageLink;
  readonly now: Date;
  /** The reader, whose own tasks say "You" in gold. */
  readonly readerId: string | undefined;
  /** Whether to say whose it is; a list of the reader's own leaves it out. */
  readonly showsOwner: boolean;
  /** In a column of the board by progress: how far along it is goes unsaid, being the column's heading. */
  readonly isInColumn?: boolean | undefined;
}

/** Who does it: "You" in gold for the reader's own. */
function Owner({ task, readerId }: Pick<TaskLineProps, "task" | "readerId">) {
  const isYours = task.owner.id === readerId;
  return (
    <Text weight="semibold" tone={isYours ? "accent" : "body"} className="text-sm">
      {isYours ? "You" : task.owner.name}
    </Text>
  );
}

type WordsProps = Omit<TaskLineProps, "tick" | "link"> & { readonly isNarrow: boolean };

function Words({ task, now, readerId, showsOwner, isInColumn, isNarrow }: WordsProps) {
  const isClosed = task.closedAt !== null || task.status === "completed";
  return (
    <View className="min-w-0 flex-1 gap-0.5">
      <Text
        weight="semibold"
        tone={isClosed ? "muted" : "primary"}
        className={cn("text-md", isClosed && "line-through")}
      >
        {task.title}
      </Text>
      <Text tone="muted" className="text-sm">
        {taskLine(task, now)}
      </Text>
      <TaskMarks task={task} isInColumn={isInColumn}>
        {isNarrow && showsOwner ? <Owner task={task} readerId={readerId} /> : null}
      </TaskMarks>
    </View>
  );
}

/**
 * One task of the tasks' page (ATasks): a box to tick it in place, what it is and for whom, by when, and who does it.
 * The box is pressed by itself, and the rest of the line opens the task.
 *
 *   <TaskLine task={task} tick={tickOf(task)} link={link(taskHref(task.id))} now={now} readerId={me} showsOwner />
 */
export function TaskLine({ tick, link, ...words }: TaskLineProps) {
  const { task, now, readerId, showsOwner, isInColumn = false } = words;
  // A name at the end of the line leaves a phone, or a third of a desk, too little for the words.
  const isNarrow = !useLayoutAt("md") || isInColumn;
  return (
    <View className="flex-row items-center border-t border-subtle" testID={`task-${task.id}`}>
      <TaskTick taskId={task.id} title={task.title} tick={tick} isAtEdge />
      <Pressable
        accessibilityLabel={taskSpoken(task, now)}
        {...pagePress(link)}
        className={cn(
          "min-h-16 min-w-0 flex-1 flex-row items-center gap-4 py-2.5 pl-1.5",
          pressableRowStyles,
          focusRingStyles,
        )}
        testID={`task-${task.id}-open`}
      >
        <Words {...words} isNarrow={isNarrow} />
        {showsOwner && !isNarrow ? (
          <View className="max-w-40 shrink-0">
            <Owner task={task} readerId={readerId} />
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}
