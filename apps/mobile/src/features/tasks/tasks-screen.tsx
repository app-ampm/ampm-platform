import { useState, type ReactNode } from "react";

import { useMe, useTaskOverview, useTasks, type CursorListResult } from "@ampm/api-client";
import type { TaskCounts, TaskSummary } from "@ampm/core";
import { EmptyState, LoadMore, QueryErrorState, Screen, ScreenHeader, Stack } from "@ampm/ui";

import { useIsCutOff } from "@/features/day-phone/use-is-cut-off";
import { TableLoading } from "@/features/hotels-admin/table-card";
import { WEDDINGS_OFF } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";

import { TaskGroup } from "./task-group";
import { TaskSheet } from "./task-sheet";
import { TasksByDay } from "./tasks-by-day";
import { TasksByProgress } from "./tasks-by-progress";
import type { TasksOf } from "./tasks-chips";
import { TasksHeader } from "./tasks-header";
import { tasksQuery, type TasksAsked, type TasksView } from "./tasks-view";
import { useTaskPermissions } from "./use-task-permissions";

const SIGN_IN = { title: "Sign in to view the tasks" } as const;

interface BodyProps {
  readonly asked: TasksAsked;
  /** How many are due when, of those asked for. */
  readonly counts: TaskCounts | undefined;
}

/** What to say when nothing answers: no match, all of it done, or nothing done yet. */
function NoTasks({ asked, isDone }: { readonly asked: TasksAsked; readonly isDone: boolean }) {
  if (asked.search !== "") {
    return (
      <EmptyState
        reason="noMatch"
        title="No tasks match"
        description="Try part of the task, or look under Done."
        testID="tasks-none-match"
      />
    );
  }
  const isMine = asked.who === "mine";
  if (isDone) {
    return (
      <EmptyState
        icon="check-circle"
        title="Nothing is done yet"
        description="What is ticked off is kept here."
        testID="tasks-none-done"
      />
    );
  }
  return (
    <EmptyState
      icon="check-circle"
      title={isMine ? "Nothing for you to do" : "Nothing to do"}
      description={
        isMine ? "What someone gives you shows here." : "What anyone is asked to do shows here."
      }
      testID="tasks-none"
    />
  );
}

type Tasks = CursorListResult<TaskSummary>;

function MoreTasks({ tasks }: { readonly tasks: Tasks }) {
  return (
    <LoadMore
      hasMore={tasks.hasMore}
      loading={tasks.isLoadingMore}
      failed={tasks.loadMoreError}
      onLoadMore={tasks.loadMore}
      testID="tasks-load-more"
    />
  );
}

/** Every task asked for under its days, or those that are done, the latest first. */
function TaskPages({ asked, counts, isDone }: BodyProps & { readonly isDone: boolean }) {
  const goToSignIn = useGoToSignIn();
  const state = isDone ? "closed" : "open";
  const tasks = useTasks({ ...tasksQuery(asked), state }, { keepPreviousData: true });
  if (tasks.isPending) return <TableLoading testID="tasks-loading" />;
  if (tasks.isError) {
    const { error, refetch } = tasks;
    return (
      <QueryErrorState error={error} onRetry={refetch} onSignIn={goToSignIn} signIn={SIGN_IN} />
    );
  }
  const { items, hasMore } = tasks;
  if (items.length === 0) return <NoTasks asked={asked} isDone={isDone} />;
  const showsOwner = asked.who === "everyone";
  const isSearching = asked.search !== "";
  return (
    <Stack gap={6}>
      {isDone ? (
        <TaskGroup
          title="Done"
          count={hasMore ? undefined : items.length}
          tasks={items}
          showsOwner={showsOwner}
          testID="tasks-done"
        />
      ) : (
        <TasksByDay
          tasks={items}
          counts={isSearching ? undefined : counts}
          showsOwner={showsOwner}
        />
      )}
      <MoreTasks tasks={tasks} />
    </Stack>
  );
}

function TasksBody({ view, asked, counts }: BodyProps & { readonly view: TasksView }) {
  if (view !== "progress") {
    return <TaskPages asked={asked} counts={counts} isDone={view === "done"} />;
  }
  return <TasksByProgress asked={tasksQuery(asked)} showsOwner={asked.who === "everyone"} />;
}

/**
 * What is asked for: everyone's on the wedding it opened on, or for someone who looks after other people's
 * tasks; their own for the rest.
 */
function useAsked({ projectId: openedOn, isMine = false }: TasksScreenProps) {
  const { looksAfterOthers } = useTaskPermissions();
  const projectId = openedOn ?? null;
  const sees = isMine || (projectId === null && !looksAfterOthers) ? "mine" : "everyone";
  const [chosen, onAsk] = useState<TasksOf | null>(null);
  // A phone keeps its owner's own tasks alone: without a signal the page opens on those (D-413).
  const isMissing = useTaskOverview({ who: sees, ...(projectId && { projectId }) }).isError;
  const isOwnOnly = useIsCutOff() && isMissing;
  const [search, onSearch] = useState("");
  return {
    asked: { ...(chosen ?? { who: isOwnOnly ? "mine" : sees, projectId }), search } as const,
    onAsk,
    onSearch,
  };
}

function OpenTasks({ tabBar, ...start }: TasksScreenProps) {
  const { canCreate } = useTaskPermissions();
  const { asked, ...changes } = useAsked(start);
  const [view, setView] = useState<TasksView>("days");
  const [isAdding, setIsAdding] = useState(false);
  const { who, projectId } = asked;
  const shown = useTaskOverview({ who, ...(projectId === null ? {} : { projectId }) }).data;
  const header = (
    <TasksHeader
      {...changes}
      shown={shown}
      who={who}
      projectId={projectId}
      view={view}
      onView={setView}
      words={asked.search}
      onNew={canCreate ? () => setIsAdding(true) : undefined}
    />
  );
  return (
    <Screen width="wide" tabBar={tabBar} header={header} contentClassName="gap-7 lg:gap-9">
      <TasksBody view={view} asked={asked} counts={shown?.counts} />
      <TaskSheet
        task={null}
        projectId={projectId}
        open={isAdding}
        onClose={() => setIsAdding(false)}
      />
    </Screen>
  );
}

/** Until it is known who asks, or why it is not: whose tasks to show depends on them. */
function NotYet() {
  const me = useMe();
  const goToSignIn = useGoToSignIn();
  if (!me.isError) return <TableLoading testID="tasks-loading" />;
  return (
    <QueryErrorState
      error={me.error}
      onRetry={() => void me.refetch()}
      onSignIn={goToSignIn}
      signIn={SIGN_IN}
    />
  );
}

export interface TasksScreenProps {
  /** Opens on one wedding's, from its page. */
  readonly projectId?: string | undefined;
  /** Opens on the reader's own, from their home. */
  readonly isMine?: boolean | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * TW-70, what the team has to do (ATasks): by the day each is due, by how far along it is, or
 * what is done; everyone's or the reader's own; one wedding's or all of them. Each is ticked in place and opens
 * its own page. Someone sees the tasks of the weddings they are on, and their own.
 *
 *   <TasksScreen projectId={wedding} tabBar={<AppTabBar />} />
 */
export function TasksScreen(props: TasksScreenProps) {
  const { isOff, userId } = useTaskPermissions();
  if (userId !== undefined && !isOff) return <OpenTasks {...props} />;
  return (
    <Screen width="wide" tabBar={props.tabBar} header={<ScreenHeader title="Tasks" />}>
      {isOff ? <EmptyState {...WEDDINGS_OFF} testID="tasks-off" /> : <NotYet />}
    </Screen>
  );
}
