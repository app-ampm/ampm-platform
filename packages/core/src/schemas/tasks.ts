import { z } from "zod";

import { CLOCK_TIME } from "../clock-times";
import { TASK_WHENS } from "../task-days";
import { cursorQuery, isoDateTime, page, storableText, uuid } from "./common";
import { weddingChangeKind } from "./large-changes";

/*
 * Contracts for the team's tasks (module M, phase 2 slice 2c): the board and list (TW-70), one task with its
 * steps, what it waits for, its files and the talk about it (TW-71), and "Yours today" on the team's home. A
 * task is the team's own and never reaches a family: what a family must decide is an approval.
 */

/** Where a task stands (permission-matrix §7, "Task"). One done or cancelled is closed; one done can open again. */
export const taskStatus = z.enum([
  "not_started",
  "in_progress",
  "blocked",
  "completed",
  "cancelled",
]);
export type TaskStatus = z.infer<typeof taskStatus>;

export const taskPriority = z.enum(["low", "normal", "high", "urgent"]);
export type TaskPriority = z.infer<typeof taskPriority>;

export const taskWhenName = z.enum(TASK_WHENS);

const person = z.object({ id: uuid, name: z.string() });

/** One task as a list shows it (TW-70). */
export const taskSummary = z.object({
  id: uuid,
  title: z.string(),
  status: taskStatus,
  priority: taskPriority,
  dueDate: z.iso.date().nullable(),
  /** On the clock where the work is, "14:00"; null when only the day matters. */
  dueTime: z.string().nullable(),
  owner: person,
  /** Its owner can't open it any more (off the wedding, or no longer with AMPM), so nobody is on it. */
  isUnattended: z.boolean(),
  /** Who gave it out; null for one the system made. */
  createdById: uuid.nullable(),
  /** Null for a task of AMPM's own, on no wedding. */
  wedding: person.nullable(),
  /** The one of the wedding's functions it is for. */
  function: person.extend({ typeKey: z.string() }).nullable(),
  steps: z.object({ done: z.number().int(), total: z.number().int() }),
  /** How many unfinished tasks must be done before this one can start. */
  waitingFor: z.number().int(),
  /** Why it is stuck; null unless it is. */
  blockedReason: z.string().nullable(),
  /** When it was done or cancelled; null while it is open. */
  closedAt: isoDateTime.nullable(),
});
export type TaskSummary = z.infer<typeof taskSummary>;

/** One page of tasks: open ones by the day they are due, closed ones by when they closed, newest first. */
export const taskList = page(taskSummary);
export type TaskList = z.infer<typeof taskList>;

/** One line of a task's own list of steps. */
export const taskStep = z.object({
  id: uuid,
  title: z.string(),
  dueDate: z.iso.date().nullable(),
  isDone: z.boolean(),
});
export type TaskStep = z.infer<typeof taskStep>;

/** A task on the other end of "waits for". */
export const linkedTask = taskSummary.pick({
  id: true,
  title: true,
  status: true,
  dueDate: true,
  owner: true,
});
export type LinkedTask = z.infer<typeof linkedTask>;

/** A file kept with a task, opened through a 15-minute link. */
export const taskFile = z.object({
  id: uuid,
  title: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number().int().nullable(),
  addedById: uuid.nullable(),
  addedAt: isoDateTime,
});
export type TaskFile = z.infer<typeof taskFile>;

/** One task in full (TW-71). */
export const taskDetail = taskSummary.omit({ steps: true }).extend({
  description: z.string().nullable(),
  createdBy: person.nullable(),
  createdAt: isoDateTime,
  steps: z.array(taskStep),
  /** Null for a reader who may not see what tasks wait for (permission-matrix §5.13). */
  links: z.object({ waitsFor: z.array(linkedTask), holdsUp: z.array(linkedTask) }).nullable(),
  files: z.array(taskFile),
  /** The kind of change it asks someone to look at again; null for a task somebody gave out. */
  looksAgainAt: weddingChangeKind.nullable(),
});
export type TaskDetail = z.infer<typeof taskDetail>;

const count = z.number().int().nonnegative();

/** How many open tasks are due when: the board's headings, and the count on the Tasks tab. */
export const taskCounts = z.object({
  late: count,
  today: count,
  week: count,
  later: count,
  undated: count,
});
export type TaskCounts = z.infer<typeof taskCounts>;

/** The numbers above the board: what is open, and which weddings it is on. */
export const taskOverview = z.object({
  /** For the wedding asked about, or for every task the reader may see. */
  counts: taskCounts,
  /** Every wedding with an open task among them, whichever one was asked about, the busiest first. */
  weddings: z.array(person.extend({ open: count, late: count })),
});
export type TaskOverview = z.infer<typeof taskOverview>;

/** Whose tasks: the reader's own to do, or everyone's the reader may see. */
export const taskWho = z.enum(["mine", "everyone"]);
export type TaskWho = z.infer<typeof taskWho>;

/** `closed` is what is done and what was cancelled; `any` is for looking one up. */
export const taskState = z.enum(["open", "not_started", "in_progress", "blocked", "closed", "any"]);
export type TaskState = z.infer<typeof taskState>;

export const taskOverviewQuery = z
  .object({ who: taskWho.default("everyone"), projectId: uuid.optional() })
  .strict();
export type TaskOverviewQuery = z.infer<typeof taskOverviewQuery>;
export type TaskOverviewInput = z.input<typeof taskOverviewQuery>;

export const taskListQuery = cursorQuery
  .extend({
    cursor: uuid.optional(),
    who: taskWho.default("everyone"),
    projectId: uuid.optional(),
    state: taskState.default("open"),
    /** `due` is what needs doing now: late, or due today. */
    when: z.enum([...TASK_WHENS, "due"]).optional(),
    q: z.string().trim().min(1).max(100).optional(),
  })
  .strict();
export type TaskListQuery = z.infer<typeof taskListQuery>;
export type TaskListInput = z.input<typeof taskListQuery>;

/** Who a task may be given to, and the weddings it may be on. */
export const taskOptions = z.object({
  /** The open weddings the reader may put a task on. */
  weddings: z.array(person),
  /** Whether they may give one out that is on no wedding. */
  canBeOnNoWedding: z.boolean(),
  /** For the wedding asked about, or for none: its team first, then the others who could open it. */
  people: z.array(person.extend({ isOnTeam: z.boolean() })),
});
export type TaskOptions = z.infer<typeof taskOptions>;

export const taskOptionsQuery = z.object({ projectId: uuid.optional() }).strict();
export type TaskOptionsQuery = z.infer<typeof taskOptionsQuery>;

const TEXT_MAX = 10_000;
const REASON_MAX = 1_000;
/** The most a task, or one step of it, is called. */
export const TASK_TITLE_MAX = 255;
/** The most steps one task holds: a longer list is a job of several tasks. */
export const TASK_STEPS_MAX = 50;
/** The most files one task holds. */
export const TASK_FILES_MAX = 20;

const optionalText = (max: number) =>
  storableText()
    .max(max)
    .nullable()
    .transform((text) => (text === "" ? null : text));

/**
 * What is wrong with a due time on its own; null when nothing is. A form asks it of what is typed, and the
 * API of what would be stored.
 *
 * @example
 * dueFault(null, "14:00"); // { path: "dueDate", message: "Choose a day too" }
 */
export function dueFault(
  dueDate: string | null,
  dueTime: string | null,
): { readonly path: "dueDate"; readonly message: string } | null {
  if (dueTime === null || dueDate !== null) return null;
  return { path: "dueDate", message: "Choose a day too" };
}

const taskFields = {
  title: storableText().min(1).max(TASK_TITLE_MAX),
  description: optionalText(TEXT_MAX),
  ownerUserId: uuid,
  dueDate: z.iso.date().nullable(),
  dueTime: z.string().regex(CLOCK_TIME, "Enter a time, such as 19:30").nullable(),
  priority: taskPriority,
  functionId: uuid.nullable(),
};

/** Give a task out (TW-70). Only its title and who does it must be given. */
export const taskCreateRequest = z
  .object({
    ...taskFields,
    projectId: uuid.nullable().default(null),
    description: taskFields.description.default(null),
    dueDate: taskFields.dueDate.default(null),
    dueTime: taskFields.dueTime.default(null),
    priority: taskPriority.default("normal"),
    functionId: taskFields.functionId.default(null),
  })
  .strict()
  .superRefine(({ dueDate, dueTime, projectId, functionId }, ctx) => {
    const fault = dueFault(dueDate, dueTime);
    if (fault) ctx.addIssue({ code: "custom", path: [fault.path], message: fault.message });
    if (functionId !== null && projectId === null) {
      ctx.addIssue({ code: "custom", path: ["projectId"], message: "Choose the wedding too" });
    }
  });
export type TaskCreateRequest = z.infer<typeof taskCreateRequest>;
/** The same as a form sends it: what has a default may be left out. */
export type TaskCreateInput = z.input<typeof taskCreateRequest>;

const SOMETHING = "Nothing to change";
const changesSomething = (request: object): boolean => Object.keys(request).length > 0;

/**
 * Edit a task. Only the fields sent change. Its wedding stays as it was given out, and where it stands moves
 * through a route of its own.
 */
export const taskUpdateRequest = z
  .object(taskFields)
  .partial()
  .strict()
  .refine(changesSomething, SOMETHING);
export type TaskUpdateRequest = z.infer<typeof taskUpdateRequest>;

/** Move a task (permission-matrix §7). One that is stuck says why, so somebody can help. */
export const taskMoveRequest = z
  .object({ status: taskStatus, blockedReason: storableText().min(1).max(REASON_MAX).optional() })
  .strict()
  .superRefine(({ status, blockedReason }, ctx) => {
    const isStuck = status === "blocked";
    if (isStuck === (blockedReason !== undefined)) return;
    const message = isStuck ? "Say what it is stuck on" : "Only a stuck task has a reason";
    ctx.addIssue({ code: "custom", path: ["blockedReason"], message });
  });
export type TaskMoveRequest = z.infer<typeof taskMoveRequest>;

const stepFields = { title: taskFields.title, dueDate: taskFields.dueDate };

/** Add a step to a task, after those it has. */
export const taskStepCreateRequest = z
  .object({ ...stepFields, dueDate: stepFields.dueDate.default(null) })
  .strict();
export type TaskStepCreateRequest = z.infer<typeof taskStepCreateRequest>;
export type TaskStepCreateInput = z.input<typeof taskStepCreateRequest>;

/** Edit a step, or tick it. Only the fields sent change. */
export const taskStepUpdateRequest = z
  .object({ ...stepFields, isDone: z.boolean() })
  .partial()
  .strict()
  .refine(changesSomething, SOMETHING);
export type TaskStepUpdateRequest = z.infer<typeof taskStepUpdateRequest>;

/** Make a task wait for another of the same wedding. */
export const taskLinkRequest = z.object({ taskId: uuid }).strict();
export type TaskLinkRequest = z.infer<typeof taskLinkRequest>;

/** One thing said about a task. Only the team reads it. */
export const taskComment = z.object({
  id: uuid,
  body: z.string(),
  author: person,
  createdAt: isoDateTime,
});
export type TaskComment = z.infer<typeof taskComment>;

/** The talk about a task, oldest first. */
export const taskCommentPage = page(taskComment);
export type TaskCommentPage = z.infer<typeof taskCommentPage>;

export const taskCommentListQuery = cursorQuery.extend({ cursor: uuid.optional() }).strict();
export type TaskCommentListQuery = z.infer<typeof taskCommentListQuery>;

export const taskCommentCreate = z.object({ body: storableText().min(1).max(TEXT_MAX) }).strict();
export type TaskCommentCreate = z.infer<typeof taskCommentCreate>;

/** What a file is called; the bytes are the body. */
export const taskFileUploadQuery = z.object({ title: storableText().min(1).max(255) }).strict();
export type TaskFileUploadQuery = z.infer<typeof taskFileUploadQuery>;

/** The answer to taking a task off the list for good. */
export const taskRemoved = z.object({ id: uuid });
export type TaskRemoved = z.infer<typeof taskRemoved>;
