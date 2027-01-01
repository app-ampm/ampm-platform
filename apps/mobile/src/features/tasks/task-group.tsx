import type { ReactNode } from "react";

import type { TaskSummary } from "@ampm/core";
import { cn, Section, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { usePageLink } from "@/navigation/use-page-link";

import { TaskLine } from "./task-line";
import { taskHref } from "./tasks.format";
import { useTaskPermissions } from "./use-task-permissions";
import { useTaskTicks } from "./use-task-ticks";

export interface TaskGroupProps {
  readonly title: string;
  /** How many it has in all, which may be more than are shown yet; left out while that is not known. */
  readonly count: number | undefined;
  /** Whether somebody should have seen to them already: the heading is gold. */
  readonly isLate?: boolean | undefined;
  readonly tasks: readonly TaskSummary[];
  readonly showsOwner: boolean;
  /** One of the columns of the board by progress. */
  readonly isColumn?: boolean | undefined;
  /** Under the tasks: the way to more, or what to say while there is none. */
  readonly children?: ReactNode;
  readonly testID: string;
}

/**
 * Tasks under one heading (ATasks), ruled on the page.
 *
 *   <TaskGroup title="Late" count={counts.late} isLate tasks={late} showsOwner testID="tasks-late" />
 */
export function TaskGroup(props: TaskGroupProps) {
  const { title, count, isLate = false, tasks, showsOwner, isColumn, children, testID } = props;
  const tickOf = useTaskTicks();
  const { userId } = useTaskPermissions();
  const link = usePageLink();
  const now = new Date();
  return (
    <Section
      title={title}
      titleClassName={cn("lg:text-3xl", isLate && "text-accent")}
      trailing={
        count === undefined ? undefined : (
          <Text tone="muted" className="text-md tabular-nums">
            {String(count)}
          </Text>
        )
      }
      testID={testID}
    >
      {tasks.length > 0 ? (
        <RowList>
          {tasks.map((task) => (
            <TaskLine
              key={task.id}
              task={task}
              tick={tickOf(task)}
              link={link(taskHref(task.id))}
              now={now}
              readerId={userId}
              showsOwner={showsOwner}
              isInColumn={isColumn}
            />
          ))}
        </RowList>
      ) : null}
      {children}
    </Section>
  );
}
