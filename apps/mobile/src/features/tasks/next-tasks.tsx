import { useTasks, type TasksQuery } from "@ampm/api-client";
import { Button, SectionError, Skeleton, Stack, Text, type PageLink } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import { TaskRow } from "./task-line";
import { taskHref } from "./tasks.format";
import { useTaskTicks } from "./use-task-ticks";

export interface NextTasksProps {
  readonly title: string;
  /** Which tasks; the first few of them show. */
  readonly asked: TasksQuery;
  readonly none: string;
  /** Whether they are one wedding's, on its own page: who does each is said then, and the wedding is not. */
  readonly isOnItsWedding?: boolean | undefined;
  /** The way to all of them, under the last. */
  readonly more: PageLink & { readonly label: string };
  readonly className?: string | undefined;
  readonly testID: string;
}

function Lines({ asked, none, isOnItsWedding = false, title }: NextTasksProps) {
  const tasks = useTasks(asked, { keepPreviousData: true });
  const tickOf = useTaskTicks();
  const link = usePageLink();
  const now = new Date();
  if (tasks.isPending) return <Skeleton className="h-24 w-full" />;
  if (tasks.isError)
    return <SectionError title={title} error={tasks.error} onRetry={tasks.refetch} />;
  if (tasks.items.length === 0) return <Text tone="muted">{none}</Text>;
  return (
    <Stack gap={0}>
      {tasks.items.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          tick={tickOf(task)}
          link={link(taskHref(task.id))}
          now={now}
          showsOwner={isOnItsWedding}
          isOnItsWedding={isOnItsWedding}
          isCompact
        />
      ))}
    </Stack>
  );
}

/**
 * A few tasks on a card of another page, each ticked in place, with the way to the rest.
 *
 *   <NextTasks title="Yours today" asked={{ who: "mine", when: "due", limit: 5 }} … testID="dashboard-tasks" />
 */
export function NextTasks(props: NextTasksProps) {
  const { title, more, className, testID } = props;
  const { label, ...page } = more;
  return (
    <Panel title={title} className={className} testID={testID}>
      <Lines {...props} />
      <Button variant="secondary" fullWidth {...page} testID={`${testID}-all`}>
        {label}
      </Button>
    </Panel>
  );
}
