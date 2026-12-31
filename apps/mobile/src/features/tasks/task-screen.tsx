import { useState, type ReactNode } from "react";

import { useMoveTask, useTask } from "@ampm/api-client";
import type { TaskDetail } from "@ampm/core";
import {
  Button,
  QueryErrorState,
  Row,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  Text,
  useLayoutAt,
} from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { StatusMark } from "@/components/status-mark";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { KeepState } from "@/lib/kept-state";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";
import { usePageLink } from "@/navigation/use-page-link";

import { bandAction, TaskBand, type BandDoors } from "./task-band";
import { TaskDetails } from "./task-details";
import { TaskDoneButton } from "./task-done-button";
import { TaskFiles } from "./task-files";
import { TaskLinks } from "./task-links";
import { VERB_DONE, VERB_STATUS } from "./task-moves";
import { changeHref, headLine, taskBand } from "./task-page.format";
import { TaskSheet } from "./task-sheet";
import { TaskStanding } from "./task-standing";
import { TaskSteps } from "./task-steps";
import { TaskTalk } from "./task-talk";
import { TASK_NOT_FOUND, tasksHref, taskStatusLook } from "./tasks.format";
import { useTaskPermissions } from "./use-task-permissions";

const BACK_LABEL = "All tasks";

interface TaskPageProps {
  readonly task: TaskDetail;
  readonly onEdit: () => void;
}

/** What whoever gave it out wrote, and the way to the change it is about. */
function About({ task }: Pick<TaskPageProps, "task">) {
  const link = usePageLink();
  const change = changeHref(task, useTaskPermissions().rightsOn(task));
  return (
    <Stack gap={2}>
      <Text className="max-w-160">{task.description}</Text>
      {change ? (
        <Row>
          <Button variant="link" size="sm" {...link(change)} testID="task-see-change">
            See what changed
          </Button>
        </Row>
      ) : null}
    </Stack>
  );
}

/** Says that a stuck task is moving again. */
function useResume({ id }: TaskDetail): () => void {
  const move = useMoveTask();
  const change = useSheetChange(() => undefined);
  const said = { title: VERB_DONE.resume, tone: "success" } as const;
  return () => change(move, { taskId: id, status: VERB_STATUS.resume }, () => said);
}

/** What this reader may do about what is said first of it, and whether anything there waits for them. */
function useBandDoors({ task, onEdit }: TaskPageProps): BandDoors & { readonly asks: boolean } {
  const { canEdit, moves } = useTaskPermissions().rightsOn(task);
  const resume = useResume(task);
  const doors = {
    onEdit: canEdit ? onEdit : undefined,
    onResume: moves.includes("resume") ? resume : undefined,
  };
  return { ...doors, asks: bandAction(taskBand(task, new Date())?.about, doors) !== undefined };
}

/** The work at the left, what is known of the task at the right; one under the other on a phone. */
function TaskBody({ task, onEdit }: TaskPageProps) {
  const isWide = useLayoutAt("lg");
  const { rightsOn, userId } = useTaskPermissions();
  const rights = rightsOn(task);
  const { asks, ...doors } = useBandDoors({ task, onEdit });
  return (
    <Stack gap={9}>
      <TaskBand task={task} {...doors} />
      <PageColumns
        look="close"
        ratio={1.7}
        main={
          <>
            <TaskSteps
              task={task}
              canEdit={rights.canEdit}
              about={task.description ? <About task={task} /> : null}
            />
            {isWide ? null : <TaskDoneButton task={task} isQuiet={asks} />}
            <TaskTalk taskId={task.id} />
          </>
        }
        side={
          <>
            <TaskDetails task={task} rights={rights} onEdit={onEdit} />
            <TaskStanding task={task} moves={rights.moves} />
            <TaskLinks task={task} rights={rights} />
            <TaskFiles task={task} rights={rights} userId={userId} />
          </>
        }
      />
    </Stack>
  );
}

/** Passing it on, for whoever may change it, and at a desk marking it as done: a narrow page has that under its steps. */
function HeadActions({ task, onEdit }: TaskPageProps) {
  const isWide = useLayoutAt("lg");
  const { asks, onEdit: give } = useBandDoors({ task, onEdit });
  return (
    <>
      {/* One nobody is on asks for this under the title already. */}
      {give && !task.isUnattended ? (
        <Button variant="secondary" onPress={give} testID="task-pass-on">
          Give it to someone
        </Button>
      ) : null}
      {isWide ? <TaskDoneButton task={task} isQuiet={asks} /> : null}
    </>
  );
}

function LoadedTask({
  task,
  tabBar,
}: Pick<TaskPageProps, "task"> & Pick<TaskScreenProps, "tabBar">) {
  const back = useBackTo(tasksHref());
  const { userId } = useTaskPermissions();
  const [isEditing, setIsEditing] = useState(false);
  const edit = (): void => setIsEditing(true);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title={task.title}
          subtitle={headLine(task, userId)}
          onBack={back}
          backLabel={BACK_LABEL}
          badge={<StatusMark {...taskStatusLook(task.status)} testID="task-status" />}
          actions={<HeadActions task={task} onEdit={edit} />}
        />
      }
      testID="task"
    >
      <KeepState>
        <TaskBody task={task} onEdit={edit} />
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
 * TW-71, one task (ATaskOne): what it is, who does it and by when, its steps, what the team says about it, its files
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
        <Stack gap={6} testID="task-loading">
          <Skeleton className="h-24 w-full rounded-md" />
          <Skeleton className="h-72 w-full rounded-md" />
        </Stack>
      )}
    </Screen>
  );
}
