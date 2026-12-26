import {
  indiaDay,
  taskListQuery,
  taskSummary,
  taskOverviewQuery,
  taskWhen,
  WEDDING_VIEW_STATUSES,
  weddingProjectListQuery,
  type ClientWeddingList,
  type ClientWeddingView,
  type TaskCounts,
  type TaskDetail,
  type TaskList,
  type TaskListQuery,
  type TaskOverview,
  type TaskSummary,
  type WeddingProjectPage,
  type WeddingProjectSummary,
} from "@ampm/core";

import { WEDDINGS_PATH } from "./hooks/wedding-keys";
import { OWN_WEDDINGS_PATH } from "./kept-own-paths";

/*
 * Lists a phone puts together from what it keeps (D-412): a list is asked for in many ways, and only the records
 * themselves are kept. They answer only what the kept records can say; for the rest there is no list without a signal.
 */

/** What the phone has to put a list together from. */
export interface KeptRecords {
  readonly weddings: readonly WeddingProjectSummary[];
  /** Those of a family, on the phone of one of theirs (D-417). */
  readonly own: readonly ClientWeddingView[];
  /** The tasks kept with those weddings, in full. */
  readonly tasks: readonly TaskDetail[];
  readonly userId: string;
  readonly now: Date;
}

const has = (words: string | undefined, ...texts: readonly (string | undefined)[]): boolean =>
  words === undefined || texts.some((text) => text?.toLowerCase().includes(words.toLowerCase()));

const isAsked = (wanted: string | undefined, id: string | undefined): boolean =>
  wanted === undefined || wanted === id;

/** The weddings asked for among those kept, the soonest first, as they came. */
function weddingsPage(
  asked: URLSearchParams,
  { weddings }: KeptRecords,
): WeddingProjectPage | null {
  const query = weddingProjectListQuery.safeParse(Object.fromEntries(asked)).data;
  if (query === undefined || query.cursor !== undefined) return null;
  const { view, status, accountId, leadUserId, destinationId, month, search } = query;
  const items = weddings.filter(
    (each) =>
      (view === undefined || WEDDING_VIEW_STATUSES[view].includes(each.status)) &&
      isAsked(status, each.status) &&
      isAsked(accountId, each.account.id) &&
      isAsked(leadUserId, each.projectLead.id) &&
      isAsked(destinationId, each.destination?.id) &&
      (month === undefined ||
        (each.dateFrom.slice(0, 7) <= month && each.dateTo.slice(0, 7) >= month)) &&
      has(search, each.code, each.name, each.account.name, each.destination?.name),
  );
  return { items, nextCursor: null };
}

/** A family's own weddings, as many as are kept: they are asked for in one way only. */
const ownWeddings = (_asked: URLSearchParams, { own }: KeptRecords): ClientWeddingList => ({
  items: [...own],
});

const CLOSED: readonly TaskSummary["status"][] = ["completed", "cancelled"];
const isClosed = ({ status }: Pick<TaskSummary, "status">): boolean => CLOSED.includes(status);

/** A task as a list shows it, from the task itself. */
export function summaryOf(task: TaskDetail): TaskSummary {
  const steps = {
    done: task.steps.filter(({ isDone }) => isDone).length,
    total: task.steps.length,
  };
  return taskSummary.parse({ ...task, steps });
}

function isInState(task: TaskSummary, state: TaskListQuery["state"]): boolean {
  if (state === "any") return true;
  if (state === "open") return !isClosed(task);
  return state === "closed" ? isClosed(task) : task.status === state;
}

function isDue({ dueDate }: TaskSummary, when: TaskListQuery["when"], now: Date): boolean {
  if (when === undefined) return true;
  if (when === "due") return dueDate !== null && dueDate <= indiaDay(now);
  return taskWhen(dueDate, now) === when;
}

const PRESSING = ["urgent", "high", "normal", "low"] as const;
const LAST = "9999";
/** Open ones by when they are due, the most pressing first; those that are done by when, the latest first. */
const inOrder = (a: TaskSummary, b: TaskSummary): number =>
  (b.closedAt ?? "").localeCompare(a.closedAt ?? "") ||
  (a.dueDate ?? LAST).localeCompare(b.dueDate ?? LAST) ||
  (a.dueTime ?? LAST).localeCompare(b.dueTime ?? LAST) ||
  PRESSING.indexOf(a.priority) - PRESSING.indexOf(b.priority) ||
  a.id.localeCompare(b.id);

/** The reader's own tasks: only those are all kept, so everyone's can't be listed. */
const ownTasks = ({ tasks, userId }: KeptRecords): TaskSummary[] =>
  tasks.filter(({ owner }) => owner.id === userId).map(summaryOf);

function tasksPage(asked: URLSearchParams, kept: KeptRecords): TaskList | null {
  const query = taskListQuery.safeParse(Object.fromEntries(asked)).data;
  if (query?.who !== "mine" || query.cursor !== undefined) return null;
  const { projectId, state, when, q } = query;
  const items = ownTasks(kept).filter(
    (task) =>
      isInState(task, state) &&
      isDue(task, when, kept.now) &&
      isAsked(projectId, task.wedding?.id) &&
      has(q, task.title, task.wedding?.name, task.owner.name),
  );
  return { items: items.sort(inOrder), nextCursor: null };
}

const NONE: TaskCounts = { late: 0, today: 0, week: 0, later: 0, undated: 0 };

function tasksOverview(asked: URLSearchParams, kept: KeptRecords): TaskOverview | null {
  const query = taskOverviewQuery.safeParse(Object.fromEntries(asked)).data;
  if (query?.who !== "mine") return null;
  const counts = { ...NONE };
  const weddings = new Map<string, TaskOverview["weddings"][number]>();
  for (const task of ownTasks(kept).filter((each) => !isClosed(each))) {
    const when = taskWhen(task.dueDate, kept.now);
    if (isAsked(query.projectId, task.wedding?.id)) counts[when] += 1;
    if (task.wedding === null) continue;
    const { id } = task.wedding;
    const on = weddings.get(id) ?? { ...task.wedding, open: 0, late: 0 };
    weddings.set(id, { ...on, open: on.open + 1, late: on.late + (when === "late" ? 1 : 0) });
  }
  return { counts, weddings: [...weddings.values()].sort((a, b) => b.open - a.open) };
}

const LISTS = new Map<string, (asked: URLSearchParams, kept: KeptRecords) => unknown>([
  [WEDDINGS_PATH, weddingsPage],
  [OWN_WEDDINGS_PATH, ownWeddings],
  ["/tasks", tasksPage],
  ["/tasks/overview", tasksOverview],
]);

const parted = (path: string): readonly [string, string] => {
  const [base = "", ...search] = path.split("?");
  return [base, search.join("?")];
};

/** Whether an address is a list a phone may put together. */
export const isKeptList = (path: string): boolean => LISTS.has(parted(path)[0]);

/**
 * A list answered from what is kept, in the shape AMPM answers it; null where the kept records can't say.
 *
 * @example
 * keptList("/tasks?who=mine&limit=100", { weddings, own: [], tasks, userId, now: new Date() });
 */
export function keptList(path: string, kept: KeptRecords): unknown {
  const [base, search] = parted(path);
  return LISTS.get(base)?.(new URLSearchParams(search), kept) ?? null;
}
