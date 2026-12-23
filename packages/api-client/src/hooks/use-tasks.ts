import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  taskDetail,
  taskList,
  taskOptions,
  taskOverview,
  taskRemoved,
  type TaskCreateInput,
  type TaskDetail,
  type TaskListInput,
  type TaskMoveRequest,
  type TaskOptions,
  type TaskOverview,
  type TaskOverviewInput,
  type TaskRemoved,
  type TaskSummary,
  type TaskUpdateRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useCursorList, type CursorListOptions } from "./use-cursor-list";
import { WEDDINGS_QUERY_KEY } from "./wedding-keys";

/*
 * The team's tasks (TW-70, TW-71): what is to do, by whom and when. What each reader sees is the server's to
 * say. A write answers with the task as it then stands, and every list and count is read again; one that is
 * refused has them read again too, since someone else may have finished or taken it first.
 */

/** Everything read about the tasks hangs under this. */
export const TASKS_QUERY_KEY = ["tasks"] as const;
export const taskKey = (taskId: string) => [...TASKS_QUERY_KEY, taskId] as const;
export const taskPath = (taskId: string) => `/tasks/${taskId}`;

/** Which tasks to list; the pages are the list's own. */
export type TasksQuery = Omit<TaskListInput, "cursor">;

interface ReadOptions {
  readonly enabled?: boolean | undefined;
  readonly refetchInterval?: number | undefined;
}

/**
 * The query string of a request about tasks, naming only what was asked for.
 *
 * @example
 * tasksSearch({ who: "mine", when: "due", limit: 5 }); // "?who=mine&when=due&limit=5"
 */
export function tasksSearch(query: TaskListInput | TaskOverviewInput): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, String(value));
  const search = params.toString();
  return search ? `?${search}` : "";
}

/**
 * Tasks the reader may see: open ones by the day they are due, closed ones by when they closed.
 *
 *   const late = useTasks({ when: "late", projectId: wedding.id });
 */
export function useTasks(query: TasksQuery = {}, options: CursorListOptions = {}) {
  const api = useApiClient();
  return useCursorList<TaskSummary>(
    [...TASKS_QUERY_KEY, "list", query],
    (cursor, signal) => {
      const asked = { ...query, ...(cursor ? { cursor } : {}) };
      return api.get(`/tasks${tasksSearch(asked)}`, taskList, signal);
    },
    options,
  );
}

/**
 * How many are open and when they are due, and on which weddings: the board's headings and the menu's count.
 *
 *   const { counts } = useTaskOverview({ who: "mine" }).data ?? {};
 */
export function useTaskOverview(query: TaskOverviewInput = {}, options: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<TaskOverview>({
    queryKey: [...TASKS_QUERY_KEY, "overview", query],
    queryFn: ({ signal }) => api.get(`/tasks/overview${tasksSearch(query)}`, taskOverview, signal),
    enabled: options.enabled ?? true,
    refetchInterval: options.refetchInterval ?? false,
  });
}

/** One task with its steps, its files and what it waits for (TW-71). */
export function useTask(taskId: string) {
  const api = useApiClient();
  return useQuery<TaskDetail>({
    queryKey: taskKey(taskId),
    queryFn: ({ signal }) => api.get(taskPath(taskId), taskDetail, signal),
  });
}

/**
 * What the task form offers: the weddings one may be on, and whom it may be given to on the one chosen, or on
 * none. Only for someone who may give one out.
 */
export function useTaskOptions(projectId: string | null, options: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<TaskOptions>({
    queryKey: [...TASKS_QUERY_KEY, "options", projectId],
    queryFn: ({ signal }) => {
      const search = projectId === null ? "" : `?projectId=${projectId}`;
      return api.get(`/tasks/options${search}`, taskOptions, signal);
    },
    enabled: options.enabled ?? true,
  });
}

/** Has every list, count and page of the tasks read again. */
export const readTasksAgain = (queryClient: QueryClient): void =>
  void queryClient.invalidateQueries({ queryKey: TASKS_QUERY_KEY });

interface TaskWrite {
  readonly method: "POST" | "PATCH" | "DELETE";
  /** What follows `/tasks`: nothing, `/<id>`, `/<id>/status`. */
  readonly path: string;
  readonly body?: object;
}

/** One write that answers with the task, put on its page as it is answered. */
export function useTaskWrite<Given>(write: (given: Given) => TaskWrite) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<TaskDetail, Error, Given>({
    mutationFn: (given) => {
      const { path, ...sent } = write(given);
      return api.request(`/tasks${path}`, { ...sent, schema: taskDetail });
    },
    onSuccess: (task) => {
      queryClient.setQueryData(taskKey(task.id), task);
      if (!task.looksAgainAt) return;
      // The list of weddings says how many of their changes somebody has still to look at.
      void queryClient.invalidateQueries({ queryKey: [...WEDDINGS_QUERY_KEY, "list"] });
    },
    onSettled: () => readTasksAgain(queryClient),
  });
}

/**
 * Give a task out: only its title and who does it must be given. A refusal names each field.
 *
 *   const add = useAddTask();
 *   add.mutate({ title: "Confirm the cars", ownerUserId, projectId, dueDate: "2027-11-19" });
 */
export function useAddTask() {
  return useTaskWrite<TaskCreateInput>((body) => ({ method: "POST", path: "", body }));
}

/** Edit a task: only the fields sent change. */
export function useUpdateTask(taskId: string) {
  return useTaskWrite<TaskUpdateRequest>((body) => ({
    method: "PATCH",
    path: `/${taskId}`,
    body,
  }));
}

/** A move of one task among those on screen. */
export type TaskMove = TaskMoveRequest & { readonly taskId: string };

/**
 * Move a task along: start it, mark it stuck with the reason, finish it, open it again, or cancel it.
 *
 *   const move = useMoveTask();
 *   move.mutate({ taskId: task.id, status: "completed" });
 */
export function useMoveTask() {
  return useTaskWrite<TaskMove>(({ taskId, ...body }) => ({
    method: "POST",
    path: `/${taskId}/status`,
    body,
  }));
}

/** Take off a task given out by mistake, before anyone starts it. */
export function useRemoveTask(taskId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<TaskRemoved, Error, void>({
    mutationFn: () => api.request(taskPath(taskId), { method: "DELETE", schema: taskRemoved }),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: taskKey(taskId) });
      readTasksAgain(queryClient);
    },
  });
}
