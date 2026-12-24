import { useState, type ReactNode } from "react";

import { useMoveTask, useTask } from "@ampm/api-client";
import type { TaskDetail } from "@ampm/core";
import {
  Button,
  Columns,
  QueryErrorState,
  Row,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  StatusChip,
  Text,
  useLayoutAt,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { KeepState } from "@/lib/kept-state";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";
import { usePageLink } from "@/navigation/use-page-link";

import { TaskBand } from "./task-band";
import { TaskDetails } from "./task-details";
import { TaskFiles } from "./task-files";
import { TaskLinks } from "./task-links";
import { VERB_DONE, VERB_STATUS } from "./task-moves";
import { changeHref } from "./task-page.format";
import { TaskSheet } from "./task-sheet";
import { TaskStanding } from "./task-standing";
import { TaskSteps } from "./task-steps";
import { TaskTalk } from "./task-talk";
import { TASK_NOT_FOUND, taskFor, tasksHref, taskStatusLook } from "./tasks.format";
import { useTaskPermissions } from "./use-task-permissions";
import { useTaskTicks } from "./use-task-ticks";

const BACK_LABEL = "Back to the tasks";

interface TaskPageProps {
  readonly task: TaskDetail;
  readonly onEdit: () => void;
}

/** Marks it as done, or opens it again; nothing for a reader who may do neither. */
function DoneButton({ task }: Pick<TaskPageProps, "task">) {
  const { isTicked, onTick } = useTaskTicks()(task);
  const isDone = task.status === "completed";
  if (!onTick && !(isTicked && !isDone)) return null;
  return (
    <Button
      variant={isDone ? "night" : "primary"}
      icon={isDone ? "undo" : "check"}
      loading={isTicked && !isDone}
      onPress={() => onTick?.()}
      testID="task-done"
    >
      {isDone ? "Open it again" : "Mark as done"}
    </Button>
  );
}

function AboutPanel({ task }: Pick<TaskPageProps, "task">) {
  const link = usePageLink();
  const change = changeHref(task, useTaskPermissions().rightsOn(task));
  if (!task.description) return null;
  return (
    <Panel title="About it" testID="task-about">
      <Text>{task.description}</Text>
      {change ? (
        <Row>
          <Button variant="secondary" size="sm" {...link(change)} testID="task-see-change">
            See what changed
          </Button>
        </Row>
      ) : null}
    </Panel>
  );
}

/** Says that a stuck task is moving again. */
function useResume({ id }: TaskDetail): () => void {
  const move = useMoveTask();
  const change = useSheetChange(() => undefined);
  const said = { title: VERB_DONE.resume, tone: "success" } as const;
  return () => change(move, { taskId: id, status: VERB_STATUS.resume }, () => said);
}

/** The work at the left, what is known of the task at the right; one column on a phone. */
function TaskParts({ task, onEdit }: TaskPageProps) {
  const isWide = useLayoutAt("lg");
  const { rightsOn, userId } = useTaskPermissions();
  const rights = rightsOn(task);
  const about = <AboutPanel task={task} />;
  const steps = <TaskSteps task={task} canEdit={rights.canEdit} />;
  const talk = <TaskTalk taskId={task.id} />;
  const links = <TaskLinks task={task} rights={rights} />;
  const details = <TaskDetails task={task} rights={rights} onEdit={onEdit} />;
  const standing = <TaskStanding task={task} moves={rights.moves} />;
  const files = <TaskFiles task={task} rights={rights} userId={userId} />;
  if (!isWide) {
    return (
      <Stack gap={4.5}>
        {about}
        {steps}
        {details}
        {standing}
        {talk}
        {files}
        {links}
      </Stack>
    );
  }
  return (
    <Columns ratios={[2, 1]} gap={4.5} align="start">
      <Stack gap={4.5}>
        {about}
        {steps}
        {talk}
        {links}
      </Stack>
      <Stack gap={4.5}>
        {details}
        {standing}
        {files}
      </Stack>
    </Columns>
  );
}

function TaskBody({ task, onEdit }: TaskPageProps) {
  const { canEdit, moves } = useTaskPermissions().rightsOn(task);
  const resume = useResume(task);
  return (
    <Stack gap={4.5}>
      <TaskBand
        task={task}
        onEdit={canEdit ? onEdit : undefined}
        onResume={moves.includes("resume") ? resume : undefined}
      />
      <TaskParts task={task} onEdit={onEdit} />
    </Stack>
  );
}

function LoadedTask({
  task,
  tabBar,
}: Pick<TaskPageProps, "task"> & Pick<TaskScreenProps, "tabBar">) {
  const back = useBackTo(tasksHref());
  const [isEditing, setIsEditing] = useState(false);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title={task.title}
          subtitle={taskFor(task)}
          onBack={back}
          backLabel={BACK_LABEL}
          badge={<StatusChip {...taskStatusLook(task.status)} testID="task-status" />}
          actions={<DoneButton task={task} />}
        />
      }
      testID="task"
    >
      <KeepState>
        <TaskBody task={task} onEdit={() => setIsEditing(true)} />
      </KeepState>
      <TaskSheet
        task={task}
        projectId={task.wedding?.id ?? null}
        open={isEditing}
        onClose={() => setIsEditing(false)}
      />
    </Screen>
  );
}

export interface TaskScreenProps {
  readonly taskId: string;
  readonly tabBar?: ReactNode;
}

/**
 * TW-71, one task (Admin-Task): what it is, who does it and by when, its steps, the talk about it, its files
 * and what it waits for. One that is not this person's to see, or that does not exist, reads the same.
 *
 *   <TaskScreen taskId={taskId} tabBar={<AppTabBar />} />
 */
export function TaskScreen({ taskId, tabBar }: TaskScreenProps) {
  const task = useTask(taskId);
  const back = useBackTo(tasksHref());
  const goToSignIn = useGoToSignIn();
  if (task.data) return <LoadedTask task={task.data} tabBar={tabBar} />;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<ScreenHeader title="Task" onBack={back} backLabel={BACK_LABEL} />}
    >
      {task.isError ? (
        <QueryErrorState
          error={task.error}
          onRetry={() => void task.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to view this task" }}
          notFound={TASK_NOT_FOUND}
        />
      ) : (
        <Stack gap={4.5} testID="task-loading">
          <Skeleton className="h-24 w-full rounded-3xl" />
          <Skeleton className="h-72 w-full rounded-3xl" />
        </Stack>
      )}
    </Screen>
  );
}
