import type { TasksQuery } from "@ampm/api-client";
import type { TaskWho } from "@ampm/core";

/** The ways to look at the tasks (TW-70): by the day each is due, by how far along it is, and what is done. */
export const TASKS_VIEWS = [
  { value: "days", label: "By day" },
  { value: "progress", label: "By progress" },
  { value: "done", label: "Done" },
] as const;
export type TasksView = (typeof TASKS_VIEWS)[number]["value"];

export const isTasksView = (value: string): value is TasksView =>
  TASKS_VIEWS.some((view) => view.value === value);

export const WHOSE = [
  { value: "everyone", label: "Everyone" },
  { value: "mine", label: "Mine" },
] as const;

/** What the page is asked to show, however it is laid out. */
export interface TasksAsked {
  readonly who: TaskWho;
  /** One wedding's; null for every one's. */
  readonly projectId: string | null;
  readonly search: string;
}

/** A page of the board holds a week of a busy team, so "Load more" is rare on it. */
const A_WEEK_OF_TASKS = 100;

/**
 * The request behind a view, naming only what was asked for.
 *
 * @example
 * tasksQuery({ who: "mine", projectId: null, search: "" }); // { who: "mine", limit: 100 }
 */
export function tasksQuery({ who, projectId, search }: TasksAsked): Omit<TasksQuery, "state"> {
  return {
    who,
    limit: A_WEEK_OF_TASKS,
    ...(projectId === null ? {} : { projectId }),
    ...(search === "" ? {} : { q: search }),
  };
}
