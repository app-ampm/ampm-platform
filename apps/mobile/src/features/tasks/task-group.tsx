import type { ReactNode } from "react";

import type { TaskSummary } from "@ampm/core";
import { Badge, Row, Stack, Text, useLayoutAt } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import { TaskLine } from "./task-line";
import { taskHref } from "./tasks.format";
import { useTaskTicks } from "./use-task-ticks";

export interface TaskGroupProps {
  readonly title: string;
  /** How many it has in all, which may be more than are shown yet; left out while that is not known. */
  readonly count: number | undefined;
  /** Whether they need someone now or soon, so the count is gold. */
  readonly isPressing?: boolean | undefined;
  readonly tasks: readonly TaskSummary[];
  readonly showsOwner: boolean;
  /** One of the columns of the board by progress. */
  readonly isColumn?: boolean | undefined;
  /** Under the tasks: the way to more, or what to say while there is none. */
  readonly children?: ReactNode;
  readonly testID: string;
}

type HeadProps = Pick<TaskGroupProps, "title" | "count" | "isPressing">;

function Count({ count, isPressing = false }: Omit<HeadProps, "title">) {
  if (count === undefined) return null;
  if (isPressing) return <Badge count={count} size="md" />;
  return (
    <Text weight="semibold" tone="muted" className="tabular-nums">
      {String(count)}
    </Text>
  );
}

/** The heading on the page itself, its cards under it (Team-Tasks). */
function PhoneGroup({ title, count, children, testID }: Omit<TaskGroupProps, "tasks">) {
  return (
    <Stack gap={2.5} testID={testID}>
      <Row justify="between" align="center">
        <Text variant="heading" accessibilityRole="header">
          {title}
        </Text>
        <Count count={count} />
      </Row>
      {children}
    </Stack>
  );
}

/**
 * Tasks under one heading: a paper card at a desk (Admin-Tasks), a heading with its cards on a phone.
 *
 *   <TaskGroup title="Late" count={counts.late} isPressing tasks={late} showsOwner testID="tasks-late" />
 */
export function TaskGroup(props: TaskGroupProps) {
  const { title, count, isPressing, tasks, showsOwner, isColumn, children, testID } = props;
  const isDesk = useLayoutAt("md");
  const tickOf = useTaskTicks();
  const link = usePageLink();
  const now = new Date();
  const lines = tasks.map((task) => (
    <TaskLine
      key={task.id}
      task={task}
      tick={tickOf(task)}
      link={link(taskHref(task.id))}
      now={now}
      showsOwner={showsOwner}
      isInColumn={isColumn}
    />
  ));
  if (!isDesk) {
    return (
      <PhoneGroup title={title} count={count} showsOwner={showsOwner} testID={testID}>
        {lines}
        {children}
      </PhoneGroup>
    );
  }
  return (
    <Panel title={title} trailing={<Count count={count} isPressing={isPressing} />} testID={testID}>
      {lines.length > 0 ? <Stack gap={0}>{lines}</Stack> : null}
      {children}
    </Panel>
  );
}
