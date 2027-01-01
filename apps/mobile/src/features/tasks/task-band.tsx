import type { TaskDetail } from "@ampm/core";
import { Button, Callout } from "@ampm/ui";

import { ActionBanner } from "@/components/action-banner";
import { NotePanel } from "@/components/note-panel";

import { closedWords, taskBand, waitsWords, type TaskBandWords } from "./task-page.format";

/** What a reader may do about what is said first; left out where they may not. */
export interface BandDoors {
  /** Opens the form, to give it to someone else. */
  readonly onEdit: (() => void) | undefined;
  /** Says it is moving again. */
  readonly onResume: (() => void) | undefined;
}

export interface TaskBandProps extends BandDoors {
  readonly task: TaskDetail;
}

interface BandAction {
  readonly label: string;
  readonly onPress: () => void;
  readonly testID: string;
}

/** The button that answers it, for a reader who may; undefined where there is nothing for them to press. */
export function bandAction(
  about: TaskBandWords["about"] | undefined,
  { onEdit, onResume }: BandDoors,
): BandAction | undefined {
  if (about === "nobody" && onEdit) {
    return { label: "Choose someone", onPress: onEdit, testID: "task-give" };
  }
  if (about === "stuck" && onResume) {
    return { label: "It’s moving again", onPress: onResume, testID: "task-resume" };
  }
  return undefined;
}

function Band({ band, ...doors }: BandDoors & { readonly band: TaskBandWords }) {
  const { about, icon, title, text } = band;
  const action = bandAction(about, doors);
  const testID = `task-band-${about}`;
  if (!action) return <NotePanel icon={icon} title={title} text={text} testID={testID} />;
  const { label, ...press } = action;
  return (
    <ActionBanner
      icon={icon}
      title={title}
      action={
        <Button variant="ink" {...press}>
          {label}
        </Button>
      }
      testID={testID}
    >
      {text}
    </ActionBanner>
  );
}

/**
 * The first thing to know about a task: that nobody has it or that it is stuck, on ivory with the button that settles
 * it, how late it is, what it waits for, or when it closed. Nothing for one that is simply still to do.
 *
 *   <TaskBand task={task} onEdit={edit} onResume={resume} />
 */
export function TaskBand({ task, ...doors }: TaskBandProps) {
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
      {band ? <Band band={band} {...doors} /> : null}
      {waits ? (
        <Callout kind="info" title={waits} testID="task-waits">
          It can be started and finished once that is done.
        </Callout>
      ) : null}
    </>
  );
}
