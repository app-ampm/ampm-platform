import {
  taskWhen,
  type LinkedTask,
  type TaskComment,
  type TaskCounts,
  type TaskCreateRequest,
  type TaskDetail,
  type TaskFile,
  type TaskOverview,
  type TaskStep,
  type TaskSummary,
  type TaskUpdateRequest,
} from "@ampm/core";

import type { StoredFields } from "../../common/changes.js";
import { clockTime, isoDay, storedDay, storedTime } from "../../db/stored-times.js";
import type { CommentRow } from "../comments/comments.repository.js";
import type { DocumentRow } from "../documents/documents.repository.js";
import type { LinkedRow, TaskLinks } from "./task-links.repository.js";
import type { StepRow } from "./task-steps.repository.js";
import type { DueCount, TaskData, TaskPatch, TaskRow } from "./tasks.repository.js";

const dayOf = (date: Date | null): string | null => (date === null ? null : isoDay(date));
const timeOf = (time: Date | null): string | null => (time === null ? null : clockTime(time));

/** A function that was taken off the wedding is named no more. */
function toFunction({ weddingFunction }: TaskRow): TaskSummary["function"] {
  if (!weddingFunction || weddingFunction.deletedAt !== null) return null;
  const { id, name, functionType } = weddingFunction;
  return { id, name, typeKey: functionType.typeKey };
}

/** One task as a list shows it. */
export function toSummary(row: TaskRow, unattended: ReadonlySet<string>): TaskSummary {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    priority: row.priority,
    dueDate: dayOf(row.dueDate),
    dueTime: timeOf(row.dueTime),
    owner: row.owner,
    isUnattended: unattended.has(row.id),
    createdById: row.createdBy,
    wedding: row.project ? { id: row.project.id, name: row.project.name } : null,
    function: toFunction(row),
    steps: {
      done: row.steps.filter(({ doneAt }) => doneAt !== null).length,
      total: row.steps.length,
    },
    waitingFor: row.waitsFor.length,
    blockedReason: row.blockedReason,
    closedAt: row.closedAt?.toISOString() ?? null,
  };
}

const toStep = ({ id, title, dueDate, doneAt }: StepRow): TaskStep => ({
  id,
  title,
  dueDate: dayOf(dueDate),
  isDone: doneAt !== null,
});

const toLinked = ({ id, title, status, dueDate, owner }: LinkedRow): LinkedTask => ({
  id,
  title,
  status,
  dueDate: dayOf(dueDate),
  owner,
});

const toFile = (document: DocumentRow): TaskFile => ({
  id: document.id,
  title: document.title,
  mimeType: document.mimeType,
  sizeBytes: document.sizeBytes,
  addedById: document.uploadedBy,
  addedAt: document.createdAt.toISOString(),
});

/** What is read beside a task's own row to show it in full. */
export interface BesideTask {
  readonly unattended: ReadonlySet<string>;
  /** Null for a reader who may not see what tasks wait for. */
  readonly links: TaskLinks | null;
  readonly files: readonly DocumentRow[];
}

/** One task in full (TW-71). */
export function toDetail(row: TaskRow, { unattended, links, files }: BesideTask): TaskDetail {
  return {
    ...toSummary(row, unattended),
    description: row.description,
    createdBy: row.creator,
    createdAt: row.createdAt.toISOString(),
    steps: row.steps.map(toStep),
    links: links && {
      waitsFor: links.waitsFor.map(toLinked),
      holdsUp: links.holdsUp.map(toLinked),
    },
    files: files.map(toFile),
  };
}

export const toComment = ({ id, body, author, createdAt }: CommentRow): TaskComment => ({
  id,
  body,
  author: { id: author.id, name: author.name },
  createdAt: createdAt.toISOString(),
});

const NONE_DUE: TaskCounts = { late: 0, today: 0, week: 0, later: 0, undated: 0 };

/**
 * The numbers above the board from the open tasks counted by wedding and day. The counts are the wedding's
 * asked about, or everything's; the weddings are always all of them, so that another can be chosen.
 *
 * @example
 * overviewOf(await tasks.dueCounts(scope), await tasks.weddingNames(scope), projectId, new Date());
 */
export function overviewOf(
  groups: readonly DueCount[],
  names: ReadonlyMap<string, string>,
  projectId: string | undefined,
  now: Date,
): TaskOverview {
  const counts = { ...NONE_DUE };
  const weddings = new Map<string, { id: string; name: string; open: number; late: number }>();
  for (const group of groups) {
    const when = taskWhen(dayOf(group.dueDate), now);
    if (projectId === undefined || group.projectId === projectId) counts[when] += group.count;
    if (group.projectId === null) continue;
    const { projectId: id } = group;
    const wedding = weddings.get(id) ?? { id, name: names.get(id) ?? "", open: 0, late: 0 };
    wedding.open += group.count;
    if (when === "late") wedding.late += group.count;
    weddings.set(id, wedding);
  }
  const busiestFirst = [...weddings.values()].sort(
    (a, b) => b.open - a.open || a.name.localeCompare(b.name),
  );
  return { counts, weddings: busiestFirst };
}

/** A stored task as an edit would send it, for what the edit changes. */
export function asSent(row: TaskRow): StoredFields<TaskUpdateRequest> {
  return {
    title: row.title,
    description: row.description,
    ownerUserId: row.ownerUserId,
    dueDate: dayOf(row.dueDate),
    dueTime: timeOf(row.dueTime),
    priority: row.priority,
    functionId: row.functionId,
  };
}

const toStoredDay = (day: string | null): Date | null => (day === null ? null : storedDay(day));
const toStoredTime = (time: string | null): Date | null =>
  time === null ? null : storedTime(time);

/** The fields of an edit as they are stored; one that is not sent stays out. */
export function toPatch({ dueDate, dueTime, ...rest }: TaskUpdateRequest): TaskPatch {
  return {
    ...rest,
    ...(dueDate === undefined ? {} : { dueDate: toStoredDay(dueDate) }),
    ...(dueTime === undefined ? {} : { dueTime: toStoredTime(dueTime) }),
  };
}

/** A new task as it is stored. */
export function toData({ dueDate, dueTime, ...rest }: TaskCreateRequest): TaskData {
  return { ...rest, dueDate: toStoredDay(dueDate), dueTime: toStoredTime(dueTime) };
}
