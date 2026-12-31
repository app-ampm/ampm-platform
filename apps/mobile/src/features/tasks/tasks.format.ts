import {
  capitalised,
  countWord,
  dayOfWeek,
  formatDay,
  formatNearDay,
  hasDayPassed,
  indiaDay,
  shortDayOfWeek,
  taskWhen,
  type TaskCounts,
  type TaskOverview,
  type TaskPriority,
  type TaskStatus,
  type TaskSummary,
  type TaskWhen,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

/*
 * The words of the team's tasks (TW-70, TW-71): when one is due, how pressing it is and where it stands. Days
 * are India's, as the team counts them, and times are on the 24-hour clock. No fetching.
 */

export const tasksHref = (projectId?: string) =>
  projectId === undefined
    ? ("/tasks" as const)
    : ({ pathname: "/tasks", params: { wedding: projectId } } as const);

/** The reader's own, from their home. */
export const MY_TASKS_HREF = { pathname: "/tasks", params: { who: "mine" } } as const;

export const taskHref = (taskId: string) =>
  ({ pathname: "/tasks/[taskId]", params: { taskId } }) as const;

/** What a task that is not there means, or one that is not this person's to see. */
export const TASK_NOT_FOUND = {
  title: "This task isn’t here",
  description: "The link may be old, or it was taken off the list.",
} as const;

export const PRIORITY_WORDS: Readonly<Record<TaskPriority, string>> = {
  low: "Can wait",
  normal: "Normal",
  high: "Important",
  urgent: "Urgent",
};

interface StatusLook {
  readonly label: string;
  readonly tone: StatusTone;
}

const STATUS: Readonly<Record<TaskStatus, StatusLook>> = {
  not_started: { label: "Not started", tone: "info" },
  in_progress: { label: "Under way", tone: "info" },
  blocked: { label: "Stuck", tone: "danger" },
  completed: { label: "Done", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const taskStatusLook = (status: TaskStatus): StatusLook => STATUS[status];

/** The heading of each group of the board. */
export const WHEN_TITLES: Readonly<Record<TaskWhen, string>> = {
  late: "Late",
  today: "Today",
  week: "Next seven days",
  later: "Later",
  undated: "No day yet",
};

type Due = Pick<TaskSummary, "dueDate" | "dueTime">;

/** "Due 4 Nov" once it is late, "14:00" or "Today" on the day, "Mon 9 Nov" before it; undefined with no day. */
export function dueWords({ dueDate, dueTime }: Due, now: Date): string | undefined {
  if (dueDate === null) return undefined;
  const when = taskWhen(dueDate, now);
  if (when === "late") return `Due ${shortDayOfWeek(dueDate).replace(/^\w+ /, "")}`;
  if (when === "today") return dueTime ?? "Today";
  return shortDayOfWeek(dueDate);
}

/** The whole of it, for the task's own page: "Mon 9 Nov 2026 at 14:00"; null with no day. */
export function dueInFull({ dueDate, dueTime }: Due): string | null {
  if (dueDate === null) return null;
  const day = `${shortDayOfWeek(dueDate).split(" ")[0] ?? ""} ${formatDay(dueDate)}`;
  return dueTime === null ? day : `${day} at ${dueTime}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** "Two days late"; undefined for one that is not. */
export function lateWords(dueDate: string | null, now: Date): string | undefined {
  if (dueDate === null || !hasDayPassed(dueDate, now)) return undefined;
  const days = Math.round((Date.parse(indiaDay(now)) - Date.parse(dueDate)) / DAY_MS);
  return capitalised(`${countWord(days)} ${days === 1 ? "day" : "days"} late`);
}

/** What it is for: "Ananya & Kabir, Sangeet"; a task on no wedding is AMPM's own. */
export const taskFor = ({ wedding, function: fn }: Pick<TaskSummary, "wedding" | "function">) =>
  wedding === null ? "AMPM" : [wedding.name, fn?.name].filter(Boolean).join(", ");

type LineOf = Due & Pick<TaskSummary, "wedding" | "function" | "closedAt" | "status">;

/** When it has to be done, or was, within a line: "two days late", "by 14:00", "by Monday", "by 14 February". */
function byWhen({ dueDate, dueTime, closedAt, status }: LineOf, now: Date): string | undefined {
  if (closedAt !== null) {
    return `${status === "cancelled" ? "cancelled" : "done"} ${formatNearDay(closedAt, now)}`;
  }
  if (dueDate === null) return undefined;
  const when = taskWhen(dueDate, now);
  if (when === "late") return lateWords(dueDate, now)?.toLowerCase();
  if (when === "today") return dueTime === null ? "today" : `by ${dueTime}`;
  if (when === "week") return `by ${dayOfWeek(dueDate).split(" ")[0] ?? ""}`;
  return `by ${formatNearDay(dueDate, now)}`;
}

/** Under a task of a list: "Ananya & Kabir, Sangeet, two days late". */
export const taskLine = (task: LineOf, now: Date): string =>
  [taskFor(task), byWhen(task, now)].filter(Boolean).join(", ");

/** What still needs doing by the end of the week: late, today and the next seven days. */
export const dueThisWeek = ({ late, today, week }: TaskCounts): number => late + today + week;

/** What needs doing now: late, or due today. */
export const dueNow = ({ late, today }: TaskCounts): number => late + today;

/** "12 to do this week" */
export function boardTitle(counts: TaskCounts | undefined): string {
  if (!counts) return "Tasks";
  const due = dueThisWeek(counts);
  return due === 0 ? "Nothing due this week" : `${due} to do this week`;
}

/**
 * How many are late, and for whom when one wedding has them all: "Three are late, all for Kapoor and Shah".
 *
 * @example
 * lateSentence({ counts, weddings }, true); // of every wedding; false for one, whose name is on the chip
 */
export function lateSentence({ counts, weddings }: TaskOverview, isOfAll: boolean): string {
  const { late } = counts;
  if (late === 0) return "Nothing is late";
  const many = `${capitalised(countWord(late))} ${late === 1 ? "is" : "are"} late`;
  const theirs = weddings.find((wedding) => wedding.late === late);
  if (!isOfAll || !theirs) return many;
  return `${many}, ${late === 1 ? "" : "all "}for ${theirs.name}`;
}

export interface TaskMarker {
  readonly key: string;
  readonly label: string;
  readonly tone: StatusTone;
}

type Marked = Pick<TaskSummary, "status" | "priority" | "waitingFor" | "isUnattended" | "closedAt">;

/** What a list says of a task besides when it is due: only what someone should know before opening it. */
export function taskMarkers(task: Marked): readonly TaskMarker[] {
  const { status, priority, waitingFor, isUnattended, closedAt } = task;
  if (closedAt !== null) {
    if (status !== "cancelled") return [];
    return [{ key: "status", label: "Cancelled", tone: "neutral" }];
  }
  const markers: TaskMarker[] = [];
  if (isUnattended) {
    markers.push({ key: "nobody", label: "Nobody is on it", tone: "danger" });
  }
  if (status === "blocked") markers.push({ key: "status", ...STATUS.blocked });
  if (status === "in_progress") markers.push({ key: "status", ...STATUS.in_progress });
  if (waitingFor > 0) {
    markers.push({ key: "waits", label: "Waits for another", tone: "warning" });
  }
  if (priority === "urgent") {
    markers.push({ key: "urgent", label: "Urgent", tone: "danger" });
  }
  return markers;
}

/** What a screen reader hears for a task of a list, its markers and who does it included. */
export function taskSpoken(task: TaskSummary, now: Date): string {
  const markers = taskMarkers(task).map(({ label }) => label);
  return [task.title, taskLine(task, now), ...markers, task.owner.name].join(", ");
}
