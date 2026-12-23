import { useTasks, type TasksQuery } from "@ampm/api-client";
import { Columns, LoadMore, SectionError, Skeleton, Text } from "@ampm/ui";

import { TaskGroup } from "./task-group";

const STAGES = [
  { state: "not_started", title: "Not started", none: "Nothing waits to be started." },
  { state: "in_progress", title: "Under way", none: "Nobody has one under way." },
  { state: "blocked", title: "Stuck", none: "Nothing is stuck." },
] as const;

type Stage = (typeof STAGES)[number];

export interface TasksByProgressProps {
  /** Whose, on which wedding, and the words looked for. */
  readonly asked: Omit<TasksQuery, "state">;
  readonly showsOwner: boolean;
}

function StageColumn({ stage, asked, showsOwner }: TasksByProgressProps & { stage: Stage }) {
  const { state, title, none } = stage;
  const tasks = useTasks({ ...asked, state }, { keepPreviousData: true });
  if (tasks.isError)
    return <SectionError title={title} error={tasks.error} onRetry={tasks.refetch} />;
  const { items, hasMore } = tasks;
  return (
    <TaskGroup
      title={title}
      count={tasks.isPending || hasMore ? undefined : items.length}
      isPressing={state === "blocked"}
      tasks={items}
      showsOwner={showsOwner}
      isColumn
      testID={`tasks-${state}`}
    >
      {tasks.isPending ? <Skeleton className="h-16 w-full" /> : null}
      {!tasks.isPending && items.length === 0 ? <Text tone="muted">{none}</Text> : null}
      <LoadMore
        hasMore={hasMore}
        loading={tasks.isLoadingMore}
        failed={tasks.loadMoreError}
        onLoadMore={tasks.loadMore}
      />
    </TaskGroup>
  );
}

/**
 * The open tasks by how far along each is: not started, under way, stuck (TW-70), the soonest due first.
 *
 *   <TasksByProgress asked={{ who, projectId }} showsOwner />
 */
export function TasksByProgress(props: TasksByProgressProps) {
  return (
    <Columns ratios={[1, 1, 1]} gap={4.5} align="start" at="lg">
      {STAGES.map((stage) => (
        <StageColumn key={stage.state} stage={stage} {...props} />
      ))}
    </Columns>
  );
}
