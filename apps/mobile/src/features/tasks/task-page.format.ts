import {
  capitalised,
  clockTime,
  countWord,
  dayInFull,
  dayOfWeek,
  formatDay,
  MONEY_CHANGES,
  relativeDay,
  type LinkedTask,
  type TaskComment,
  type TaskDetail,
  type TaskFile,
} from "@ampm/core";
import type { IconName } from "@ampm/ui";
import type { Href } from "expo-router";

import {
  documentKindLabel,
  documentSizeText,
} from "@/features/hotels-admin/hotel-documents.format";

import { weddingBudgetHref, weddingHref } from "@/features/weddings/weddings.format";

import { lateWords, taskFor, taskStatusLook } from "./tasks.format";
import type { TaskRights } from "./use-task-permissions";

/* The words of one task's page (TW-71). No fetching. */

const atTime = (dueTime: string | null): string => (dueTime === null ? "" : ` at ${dueTime}`);

/** The whole of when it is due: "Monday 9 November 2026 at 14:00"; null with no day. */
export const dueOnPage = ({ dueDate, dueTime }: Pick<TaskDetail, "dueDate" | "dueTime">) =>
  dueDate === null ? null : `${dayInFull(dueDate)}${atTime(dueTime)}`;

type HeadedTask = Pick<
  TaskDetail,
  "wedding" | "function" | "owner" | "dueDate" | "dueTime" | "closedAt"
>;

/** Under its title: "Ananya & Kabir, Sangeet. Zoya Khan does it, by Monday 9 November at 14:00." */
export function headLine(task: HeadedTask, readerId: string | undefined): string {
  const { owner, dueDate, dueTime, closedAt } = task;
  const about = taskFor(task);
  if (closedAt !== null) return about;
  const who = owner.id === readerId ? "You do it" : `${owner.name} does it`;
  const by = dueDate === null ? "" : `, by ${dayOfWeek(dueDate)}${atTime(dueTime)}`;
  return `${about}. ${who}${by}.`;
}

/** "2 of 4" beside the steps; undefined with none. */
export function stepsDone(steps: TaskDetail["steps"]): string | undefined {
  if (steps.length === 0) return undefined;
  return `${steps.filter(({ isDone }) => isDone).length} of ${steps.length}`;
}

/** Who said it and when: "Zoya Khan, today, 09:20". */
export function commentMeta({ author, createdAt }: TaskComment, isMine: boolean, now: Date) {
  const day = relativeDay(createdAt, now);
  const when = /^\d/.test(day) ? day : day.toLowerCase();
  return `${isMine ? "You" : author.name}, ${when}, ${clockTime(createdAt)}`;
}

/** "PDF, 1.2 MB" */
export const fileFacts = ({ mimeType, sizeBytes }: TaskFile): string =>
  [documentKindLabel(mimeType), sizeBytes === null ? null : documentSizeText(sizeBytes)]
    .filter(Boolean)
    .join(", ");

/** What a file is called until someone says otherwise: its own name, without what follows the last dot. */
export function titleOfFile(name: string): string {
  const title = name.replace(/\.[^.]+$/, "").trim();
  return title === "" ? "File" : title.slice(0, 255);
}

/** Under a task on the other end of "waits for": "Zoya Khan, due Monday 9 November". */
export const linkedLine = ({ owner, dueDate }: LinkedTask): string =>
  dueDate === null ? owner.name : `${owner.name}, due ${dayOfWeek(dueDate)}`;

export const isUnfinished = ({ status }: Pick<LinkedTask, "status">): boolean =>
  status !== "completed" && status !== "cancelled";

export interface TaskBandWords {
  readonly about: "nobody" | "stuck" | "late";
  readonly icon: IconName;
  readonly title: string;
  readonly text: string;
}

const waitingOn = (task: Pick<TaskDetail, "links">): string => {
  const held = (task.links?.holdsUp ?? []).filter(isUnfinished).length;
  if (held === 0) return "";
  return held === 1
    ? " Another task waits for it."
    : ` ${capitalised(countWord(held))} other tasks wait for it.`;
};

type Banded = Pick<
  TaskDetail,
  "closedAt" | "isUnattended" | "owner" | "status" | "blockedReason" | "dueDate" | "links"
>;

/** The one thing someone should see first on an open task: nobody has it, it is stuck, or it is late. */
export function taskBand(task: Banded, now: Date): TaskBandWords | null {
  const { closedAt, isUnattended, owner, status, blockedReason, dueDate } = task;
  if (closedAt !== null) return null;
  if (isUnattended) {
    const text = `${owner.name} can’t open it any more. Give it to someone else.`;
    return { about: "nobody", icon: "user", title: "Nobody is on it", text };
  }
  const late = lateWords(dueDate, now);
  if (status === "blocked") {
    const title = late ? `Stuck, and ${late.toLowerCase()}` : "Stuck";
    return { about: "stuck", icon: "alert-circle", title, text: blockedReason ?? "" };
  }
  if (!late || dueDate === null) return null;
  const text = `It was due on ${dayOfWeek(dueDate)}.${waitingOn(task)}`;
  return { about: "late", icon: "alert-circle", title: late, text };
}

/** Over a task that is closed: "Done on 5 Nov 2026"; null while it is open. */
export function closedWords({ closedAt, status }: Pick<TaskDetail, "closedAt" | "status">) {
  if (closedAt === null) return null;
  return `${taskStatusLook(status).label} on ${formatDay(closedAt)}`;
}

/** What must be done first, named while there are few: "It waits for “Get the fire permit”". */
export function waitsWords({ links, waitingFor }: Pick<TaskDetail, "links" | "waitingFor">) {
  if (waitingFor === 0) return null;
  const [first, ...rest] = (links?.waitsFor ?? []).filter(isUnfinished);
  if (first && rest.length === 0) return `It waits for “${first.title}”`;
  return `It waits for ${countWord(waitingFor)} other ${waitingFor === 1 ? "task" : "tasks"}`;
}

/**
 * Where the change a task has someone look at again can be read (D-327): the budget for one of money, the
 * wedding's page for the rest. Null for a task somebody gave out, and for a reader who may not read the change.
 */
export function changeHref(
  { wedding, looksAgainAt }: Pick<TaskDetail, "wedding" | "looksAgainAt">,
  { canOpenWedding, readsBudget }: Pick<TaskRights, "canOpenWedding" | "readsBudget">,
): Href | null {
  if (!wedding || looksAgainAt === null) return null;
  if (MONEY_CHANGES.has(looksAgainAt)) return readsBudget ? weddingBudgetHref(wedding.id) : null;
  return canOpenWedding ? weddingHref(wedding.id) : null;
}
