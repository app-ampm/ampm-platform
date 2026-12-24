import { useMemo, useState } from "react";

import { useAddTask, useTaskOptions, useUpdateTask } from "@ampm/api-client";
import { isAppError, type TaskDetail, type TaskOptions } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import {
  useBlockedSave,
  useSheetDraft,
  type BlockedSave,
} from "@/features/hotels-admin/use-sheet-form";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkTask,
  draftFromTask,
  NO_TASK_ERRORS,
  TASK_FIELD_LABELS,
  TASK_FIELD_ORDER,
  taskBody,
  taskChanges,
  taskRefusals,
  weddingOf,
  type TaskDraft,
  type TaskErrors,
  type TaskField,
} from "./task-form";

export interface TaskFormTarget {
  /** The task being changed; null gives a new one out. */
  readonly task: TaskDetail | null;
  /** The wedding a new one starts on, the one the list is showing; null for none yet. */
  readonly projectId: string | null;
  readonly open: boolean;
  readonly onClose: () => void;
}

export interface TaskForm extends Pick<BlockedSave<TaskField>, "fieldRef"> {
  readonly draft: TaskDraft;
  readonly patch: (next: Partial<TaskDraft>) => void;
  /** None until a save has been blocked, by the checks here or by the server. */
  readonly errors: Partial<TaskErrors>;
  /** The weddings and the people offered; undefined until they are read. */
  readonly options: TaskOptions | undefined;
  readonly isPending: boolean;
  readonly submit: () => void;
}

const NO_REFUSALS: Partial<TaskErrors> = {};

/** The server's refusals, each under its field until the draft changes. */
function useRefusals(blocked: BlockedSave<TaskField>["blocked"]) {
  const [refusals, setRefusals] = useState(NO_REFUSALS);
  return {
    refusals,
    clear: () => setRefusals(NO_REFUSALS),
    /** Whether the form shows this refusal itself, so no toast need repeat it. */
    show: (error: Error): boolean => {
      if (!isAppError(error) || error.code !== "validation_failed") return false;
      const placed = taskRefusals(error.details ?? []);
      setRefusals(placed);
      return blocked({ ...NO_TASK_ERRORS, ...placed });
    },
  };
}

/** The errors that are there, so that a field with none keeps the server's word on it. */
const withFaults = (errors: TaskErrors): Partial<TaskErrors> =>
  Object.fromEntries(Object.entries(errors).filter(([, message]) => message !== undefined));

/**
 * The state, the checks and the save of a task's sheet: an edit sends only what it changed, and one that
 * changed nothing closes the sheet. A refusal the server names a field for is shown on it.
 *
 *   const form = useTaskForm({ task: null, projectId, open, onClose });
 */
export function useTaskForm({ task, projectId, open, onClose }: TaskFormTarget): TaskForm {
  const add = useAddTask();
  const update = useUpdateTask(task?.id ?? "");
  const change = useSheetChange(onClose);
  const source = useMemo(() => ({ task, projectId }), [task, projectId]);
  const sheet = useSheetDraft(open, source, draftFromTask);
  const { draft, showErrors, setShowErrors } = sheet;
  const options = useTaskOptions(weddingOf(draft), { enabled: open });
  const checks = useBlockedSave(TASK_FIELD_LABELS, TASK_FIELD_ORDER);
  const { refusals, clear, show } = useRefusals(checks.blocked);
  const isPending = add.isPending || update.isPending;
  const opened = draftFromTask(source);
  const check = (): TaskErrors => checkTask(draft, opened, new Date());
  const patch = (next: Partial<TaskDraft>): void => {
    clear();
    sheet.patch(next);
  };
  const submit = (): void => {
    if (isPending) return;
    const errors = check();
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors)) return;
    if (!task) {
      const given = (made: TaskDetail) =>
        ({ title: `${made.owner.name} has it now`, tone: "success" }) as const;
      return change(add, taskBody(draft), given, show);
    }
    const body = taskChanges(draft, opened);
    if (Object.keys(body).length === 0) return onClose();
    change(update, body, () => ({ title: "The task is saved", tone: "success" }), show);
  };
  const errors = { ...refusals, ...(showErrors ? withFaults(check()) : {}) };
  const { fieldRef } = checks;
  return { draft, patch, errors, options: options.data, fieldRef, isPending, submit };
}
