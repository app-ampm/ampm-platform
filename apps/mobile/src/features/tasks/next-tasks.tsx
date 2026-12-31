import { useTasks, type TasksQuery } from "@ampm/api-client";
import { Button, Section, SectionError, Skeleton, Text, type PageLink } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { usePageLink } from "@/navigation/use-page-link";

import { TaskRow } from "./task-row";
import { taskHref } from "./tasks.format";
import { useTaskTicks } from "./use-task-ticks";

export interface NextTasksProps {
  readonly title: string;
  /** Which tasks; the first few of them show. */
  readonly asked: TasksQuery;
  readonly none: string;
  /** Whether they are one wedding's, on its own page: who does each is said then, and the wedding is not. */
  readonly isOnItsWedding?: boolean | undefined;
  /** The way to all of them, beside the title. */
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
    <RowList>
      {tasks.items.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          tick={tickOf(task)}
          link={link(taskHref(task.id))}
          now={now}
          showsOwner={isOnItsWedding}
          isOnItsWedding={isOnItsWedding}
        />
      ))}
    </RowList>
  );
}

/**
 * A few tasks as a part of another page, each ticked in place, with the way to the rest.
 *
 *   <NextTasks title="Yours today" asked={{ who: "mine", when: "due", limit: 5 }} … testID="dashboard-tasks" />
 */
export function NextTasks(props: NextTasksProps) {
  const { title, more, className, testID } = props;
  const { label, ...page } = more;
  return (
    <Section
      title={title}
      trailing={
        <Button variant="link" size="sm" {...page} testID={`${testID}-all`}>
          {label}
        </Button>
      }
      className={className}
      testID={testID}
    >
      <Lines {...props} />
    </Section>
  );
}
