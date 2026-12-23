import type { TaskStatus, TaskSummary } from "@ampm/core";
import { canMoveTask, canTask, type PolicyPrincipal, type TaskPeople } from "@ampm/policy";

/** What can be done about where a task stands. */
export type TaskVerb = "start" | "finish" | "stick" | "resume" | "reopen" | "cancel" | "remove";

/** Where each leaves the task; one taken off is gone instead. */
export const VERB_STATUS: Readonly<Record<Exclude<TaskVerb, "remove">, TaskStatus>> = {
  start: "in_progress",
  finish: "completed",
  stick: "blocked",
  resume: "in_progress",
  reopen: "in_progress",
  cancel: "cancelled",
};

type MovedTask = Pick<TaskSummary, "status" | "owner" | "createdById" | "wedding" | "waitingFor">;

/** What decides who reaches a task, as the server weighs it. */
export const peopleOf = ({
  owner,
  createdById,
  wedding,
}: Pick<MovedTask, "owner" | "createdById" | "wedding">): TaskPeople => ({
  projectId: wedding?.id ?? null,
  ownerId: owner.id,
  creatorId: createdById,
});

/** The way back to work from each status: a task is started, moves on, or is opened again. */
const TO_WORK: Readonly<Partial<Record<TaskStatus, TaskVerb>>> = {
  not_started: "start",
  blocked: "resume",
  completed: "reopen",
};

/**
 * The moves open to this person on this task, decided as the server does (permission-matrix §7): whoever does
 * it, its wedding's Project Manager and a Super Admin move it along; whoever gave it out cancels it. One that
 * waits for another can't start or finish yet.
 *
 * @example
 * openTaskMoves(principal, task).includes("finish"); // whether its tick is theirs to press
 */
export function openTaskMoves(
  principal: PolicyPrincipal | null,
  task: MovedTask,
): readonly TaskVerb[] {
  if (!principal) return [];
  const { status, waitingFor } = task;
  const people = peopleOf(task);
  const may = (to: TaskStatus): boolean => canMoveTask(principal, people, status, to);
  const canGoOn = waitingFor === 0 || status === "completed";
  const moves: TaskVerb[] = [];
  const toWork = TO_WORK[status];
  if (canGoOn && may("completed")) moves.push("finish");
  if (toWork && canGoOn && may("in_progress")) moves.push(toWork);
  if (may("blocked")) moves.push("stick");
  if (may("cancelled")) moves.push("cancel");
  if (status === "not_started" && canTask(principal, "delete", people)) moves.push("remove");
  return moves;
}

export interface TaskMoveWords {
  readonly title: string;
  readonly description: string;
  readonly confirm: string;
}

/** What is asked before the two moves that end a task without its being done. */
export function taskMoveWords(verb: "cancel" | "remove"): TaskMoveWords {
  if (verb === "remove") {
    return {
      title: "Take this task off?",
      description: "Use this for one given out by mistake. It goes for everyone.",
      confirm: "Take it off",
    };
  }
  return {
    title: "Cancel this task?",
    description:
      "It is no longer needed. It stays under Done, and can’t be opened again: give out a new one instead.",
    confirm: "Cancel the task",
  };
}

/** The toast once a move is made. */
export const VERB_DONE: Readonly<Record<TaskVerb, string>> = {
  start: "It’s under way",
  finish: "Done",
  stick: "It’s marked as stuck",
  resume: "It’s moving again",
  reopen: "It’s open again",
  cancel: "The task is cancelled",
  remove: "The task is off the list",
};
