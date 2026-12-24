import type { TaskDetail } from "@ampm/core";
import { Button, Callout } from "@ampm/ui";

import { ActionBanner } from "@/components/action-banner";

import { closedWords, taskBand, waitsWords, type TaskBandWords } from "./task-page.format";

export interface TaskBandProps {
  readonly task: TaskDetail;
  /** Opens the form, to give it to someone else; left out for a reader who may not. */
  readonly onEdit: (() => void) | undefined;
  /** Says it is moving again; left out for a reader who may not. */
  readonly onResume: (() => void) | undefined;
}

function BandAction({ about, onEdit, onResume }: Omit<TaskBandProps, "task"> & TaskBandWords) {
  if (about === "nobody" && onEdit) {
    return (
      <Button variant="ink" onPress={onEdit} testID="task-give">
        Choose someone
      </Button>
    );
  }
  if (about !== "stuck" || !onResume) return null;
  return (
    <Button variant="ink" onPress={onResume} testID="task-resume">
      It’s moving again
    </Button>
  );
}

/**
 * The first thing to know about a task (Admin-Task): that nobody has it, that it is stuck and why, how late it
 * is, what it waits for, or when it closed. Nothing for one that is simply still to do.
 *
 *   <TaskBand task={task} onEdit={edit} onResume={resume} />
 */
export function TaskBand({ task, onEdit, onResume }: TaskBandProps) {
  const closed = closedWords(task);
  if (closed) {
    return (
      <Callout kind="info" title={closed} testID="task-closed">
        {task.status === "completed"
          ? "Open it again if something is still left."
          : "It can’t be opened again. Give out a new task instead."}
      </Callout>
    );
  }
  const band = taskBand(task, new Date());
  const waits = waitsWords(task);
  return (
    <>
      {band ? (
        <ActionBanner
          icon={band.icon}
          title={band.title}
          action={<BandAction {...band} onEdit={onEdit} onResume={onResume} />}
          testID={`task-band-${band.about}`}
        >
          {band.text}
        </ActionBanner>
      ) : null}
      {waits ? (
        <Callout kind="info" title={waits} testID="task-waits">
          It can be started and finished once that is done.
        </Callout>
      ) : null}
    </>
  );
}
