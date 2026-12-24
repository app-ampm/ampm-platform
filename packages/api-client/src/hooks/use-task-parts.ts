import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  documentLinkView,
  taskComment,
  taskCommentPage,
  taskDetail,
  type DocumentLinkView,
  type TaskComment,
  type TaskDetail,
  type TaskStepCreateInput,
  type TaskStepUpdateRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useCursorList } from "./use-cursor-list";
import { readTasksAgain, taskKey, taskPath, useTaskWrite } from "./use-tasks";

/* What one task holds (TW-71): its steps, what it waits for, its files and the talk about it. */

/** Add a step after those the task has. */
export function useAddTaskStep(taskId: string) {
  return useTaskWrite<TaskStepCreateInput>((body) => ({
    method: "POST",
    path: `/${taskId}/steps`,
    body,
  }));
}

/**
 * Edit a step, or tick it. Only the fields sent change.
 *
 *   const update = useUpdateTaskStep(task.id);
 *   update.mutate({ stepId: step.id, isDone: true });
 */
export function useUpdateTaskStep(taskId: string) {
  return useTaskWrite<TaskStepUpdateRequest & { readonly stepId: string }>(
    ({ stepId, ...body }) => ({ method: "PATCH", path: `/${taskId}/steps/${stepId}`, body }),
  );
}

/** Take a step off, by its id. */
export function useRemoveTaskStep(taskId: string) {
  return useTaskWrite<string>((stepId) => ({
    method: "DELETE",
    path: `/${taskId}/steps/${stepId}`,
  }));
}

/** Make the task wait for another of its wedding's, by that one's id. */
export function useAddTaskLink(taskId: string) {
  return useTaskWrite<string>((otherId) => ({
    method: "POST",
    path: `/${taskId}/waits-for`,
    body: { taskId: otherId },
  }));
}

/** Stop the task waiting for another, by that one's id. */
export function useRemoveTaskLink(taskId: string) {
  return useTaskWrite<string>((otherId) => ({
    method: "DELETE",
    path: `/${taskId}/waits-for/${otherId}`,
  }));
}

const commentsKey = (taskId: string) => [...taskKey(taskId), "comments"] as const;

/** What the team said about a task, oldest first. */
export function useTaskComments(taskId: string) {
  const api = useApiClient();
  return useCursorList<TaskComment>(commentsKey(taskId), (cursor, signal) => {
    const search = cursor ? `?cursor=${cursor}` : "";
    return api.get(`${taskPath(taskId)}/comments${search}`, taskCommentPage, signal);
  });
}

/** Say something about a task; whoever does it and whoever gave it out are told. */
export function useAddTaskComment(taskId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<TaskComment, Error, string>({
    mutationFn: (body) =>
      api.request(`${taskPath(taskId)}/comments`, {
        method: "POST",
        body: { body },
        schema: taskComment,
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: commentsKey(taskId) }),
  });
}

/**
 * Keep a file with a task. The server types it by its content and scans it: a PDF or a picture.
 *
 *   const add = useAddTaskFile(task.id);
 *   add.mutate({ title: "Car list", file: picked.file });
 */
export function useAddTaskFile(taskId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<TaskDetail, Error, { readonly title: string; readonly file: BodyInit }>({
    mutationFn: ({ title, file }) =>
      api.upload(`${taskPath(taskId)}/files?${new URLSearchParams({ title }).toString()}`, {
        body: file,
        contentType: "application/octet-stream",
        schema: taskDetail,
      }),
    onSuccess: (task) => queryClient.setQueryData(taskKey(taskId), task),
    onSettled: () => readTasksAgain(queryClient),
  });
}

/** Take a file off a task, by its id. */
export function useRemoveTaskFile(taskId: string) {
  return useTaskWrite<string>((documentId) => ({
    method: "DELETE",
    path: `/${taskId}/files/${documentId}`,
  }));
}

/**
 * Mint a 15-minute link to a task's file. A mutation, not a query: every link is written down, so it runs
 * once per press.
 *
 *   const link = useTaskFileLink(task.id);
 *   link.mutate(file.id, { onSuccess: ({ url }) => void Linking.openURL(url) });
 */
export function useTaskFileLink(taskId: string) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, string>({
    mutationFn: async (documentId) => {
      const path = `${taskPath(taskId)}/files/${documentId}/link`;
      const link = await api.request(path, { method: "POST", schema: documentLinkView });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}
