import {
  CLOCK_TIME,
  dueFault,
  hasDayPassed,
  isIsoDate,
  type ErrorDetail,
  type TaskCreateInput,
  type TaskDetail,
  type TaskOptions,
  type TaskPriority,
  type TaskUpdateRequest,
} from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";

import { PRIORITY_WORDS } from "./tasks.format";

/*
 * What the form for a task holds and sends (TW-70, TW-71). Its wedding is chosen first, since the people and
 * the functions offered are that wedding's; once it is given out, its wedding stays. No fetching, no rendering.
 */

/** On no wedding, or for no one function: choices like the others, so that nothing is left out unnoticed. */
export const NONE = "none";

export interface TaskDraft {
  readonly title: string;
  /** Empty until one is chosen; `NONE` for a task of AMPM's own. */
  readonly projectId: string;
  readonly functionId: string;
  readonly ownerId: string;
  readonly day: string;
  readonly time: string;
  readonly priority: TaskPriority;
  readonly description: string;
}

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const TASK_FIELD_LABELS = {
  title: "What needs doing",
  projectId: "Wedding",
  functionId: "Function",
  ownerId: "Who does it",
  day: "Due",
  time: "Time",
} as const;
export type TaskField = keyof typeof TASK_FIELD_LABELS;
export const TASK_FIELD_ORDER = Object.keys(TASK_FIELD_LABELS) as readonly TaskField[];
export type TaskErrors = Readonly<Record<TaskField, string | undefined>>;

export const NO_TASK_ERRORS: TaskErrors = {
  title: undefined,
  projectId: undefined,
  functionId: undefined,
  ownerId: undefined,
  day: undefined,
  time: undefined,
};

/** What the sheet opens on: a task to change, or a new one, for the wedding the list is showing. */
export interface TaskFormSource {
  readonly task: TaskDetail | null;
  readonly projectId: string | null;
}

export function draftFromTask({ task, projectId }: TaskFormSource): TaskDraft {
  if (!task) {
    return {
      title: "",
      projectId: projectId ?? "",
      functionId: NONE,
      ownerId: "",
      day: "",
      time: "",
      priority: "normal",
      description: "",
    };
  }
  return {
    title: task.title,
    projectId: task.wedding?.id ?? NONE,
    functionId: task.function?.id ?? NONE,
    ownerId: task.owner.id,
    day: task.dueDate ?? "",
    time: task.dueTime ?? "",
    priority: task.priority,
    description: task.description ?? "",
  };
}

/** The wedding a draft is for: null for AMPM's own, and before one is chosen. */
export const weddingOf = ({ projectId }: Pick<TaskDraft, "projectId">): string | null =>
  projectId === "" || projectId === NONE ? null : projectId;

/** The draft once a wedding is chosen: its functions and its people are not the last one's. */
export function withWedding(draft: TaskDraft, projectId: string): TaskDraft {
  if (projectId === draft.projectId) return draft;
  return { ...draft, projectId, functionId: NONE, ownerId: "" };
}

function dayError(draft: TaskDraft, opened: TaskDraft, now: Date): string | undefined {
  const { day, time } = draft;
  if (day.trim() === "") return dueFault(null, textOrNull(time))?.message;
  if (!isIsoDate(day)) return "Enter a whole date, like 12 February 2027";
  return day !== opened.day && hasDayPassed(day, now) ? "That day has passed" : undefined;
}

const ownerError = ({ projectId, ownerId }: TaskDraft): string | undefined => {
  if (ownerId !== "") return undefined;
  return projectId === "" ? "Choose the wedding first" : "Choose who does it";
};

/** What is wrong with a draft; a late task keeps the day it had until another is chosen. */
export function checkTask(draft: TaskDraft, opened: TaskDraft, now: Date): TaskErrors {
  const { title, projectId, time } = draft;
  const isTime = time.trim() === "" || CLOCK_TIME.test(time);
  return {
    title: textOrNull(withoutNul(title)) === null ? "Say what needs doing" : undefined,
    projectId: projectId === "" ? "Choose the wedding it is for" : undefined,
    functionId: undefined,
    ownerId: ownerError(draft),
    day: dayError(draft, opened, now),
    time: isTime ? undefined : "Enter a time, such as 19:30",
  };
}

const fieldsOf = (draft: TaskDraft) => ({
  title: withoutNul(draft.title).trim(),
  functionId: draft.functionId === NONE ? null : draft.functionId,
  ownerUserId: draft.ownerId,
  dueDate: textOrNull(draft.day),
  dueTime: textOrNull(draft.time),
  priority: draft.priority,
  description: textOrNull(withoutNul(draft.description)),
});

/** What a new task sends, once the draft has passed its checks: blanks as nothing. */
export const taskBody = (draft: TaskDraft): TaskCreateInput => ({
  ...fieldsOf(draft),
  projectId: weddingOf(draft),
});

/** What an edit sends: only what changed since the sheet opened. */
export const taskChanges = (draft: TaskDraft, opened: TaskDraft): TaskUpdateRequest =>
  changedEntries(fieldsOf(draft), fieldsOf(opened));

/** The field each part of a request is shown in. */
const FIELD_OF: ReadonlyMap<string, TaskField> = new Map([
  ["title", "title"],
  ["projectId", "projectId"],
  ["functionId", "functionId"],
  ["ownerUserId", "ownerId"],
  ["dueDate", "day"],
  ["dueTime", "time"],
]);

/** The server's refusals under the sheet's fields; none for a refusal about anything else. */
export function taskRefusals(details: readonly ErrorDetail[]): Partial<TaskErrors> {
  const placed: Partial<Record<TaskField, string>> = {};
  for (const { path, message } of details) {
    const field = FIELD_OF.get(path ?? "");
    if (field) placed[field] ??= message;
  }
  return placed;
}

type Option = SelectOption<string>;

const named = ({ id, name }: { readonly id: string; readonly name: string }): Option => ({
  value: id,
  label: name,
});

/** The weddings a new task may be on, with AMPM's own first for someone who may give one of those out. */
export function weddingOptions(options: TaskOptions | undefined): readonly Option[] {
  const own = { value: NONE, label: "No wedding", description: "AMPM’s own work" };
  return [...(options?.canBeOnNoWedding ? [own] : []), ...(options?.weddings ?? []).map(named)];
}

/** The people it may be given to, a wedding's team first; whoever has it stays while the list is read. */
export function peopleOptions(
  options: TaskOptions | undefined,
  { projectId }: Pick<TaskDraft, "projectId">,
  owner: TaskDetail["owner"] | undefined,
): readonly Option[] {
  const isOnWedding = weddingOf({ projectId }) !== null;
  const people = (options?.people ?? []).map((person) => ({
    ...named(person),
    ...(isOnWedding && !person.isOnTeam ? { description: "Not on this wedding’s team" } : {}),
  }));
  if (!owner || people.some(({ value }) => value === owner.id)) return people;
  return [named(owner), ...people];
}

/** The wedding's functions, with none of them first; the task's own stays though it was cancelled since. */
export function functionOptions(
  functions: readonly { readonly id: string; readonly name: string }[],
  own: { readonly id: string; readonly name: string } | null | undefined,
): readonly Option[] {
  const known = functions.map(named);
  const isKnown = !own || known.some(({ value }) => value === own.id);
  return [{ value: NONE, label: "No one function" }, ...(isKnown ? [] : [named(own)]), ...known];
}

export const PRIORITY_OPTIONS = (["low", "normal", "high", "urgent"] as const).map((value) => ({
  value,
  label: PRIORITY_WORDS[value],
}));
