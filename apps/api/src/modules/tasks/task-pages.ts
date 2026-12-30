import { errors, taskPriority, type TaskPriority, type TaskState } from "@ampm/core";

import { afterPlace, during, type SortKey } from "../../db/after-place.js";
import type { Prisma } from "../../generated/prisma/client.js";

type Where = Prisma.TaskWhereInput;
type Key = SortKey<Where>;

/** What a task is sorted by. */
interface Sorted {
  readonly id: string;
  readonly dueDate: Date | null;
  readonly dueTime: Date | null;
  readonly priority: TaskPriority;
  readonly closedAt: Date | null;
}

/** An order of tasks, and the place of one of them in it, as a cursor says it and as the database is asked. */
interface TaskOrder {
  readonly orderBy: Prisma.TaskOrderByWithRelationInput[];
  readonly placeOf: (row: Sorted) => string;
  /** What comes after the place, or null when this order never gave one like it. */
  readonly after: (place: string) => Where | null;
}

const ID = "([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})";
const MOMENT = "(\\d{1,15}|-)";
const PRIORITIES = taskPriority.options;

const written = (moment: Date | null): string => (moment === null ? "-" : `${moment.getTime()}`);
const read = (text: string): Date | null => (text === "-" ? null : new Date(Number(text)));

/** Sorted by a day or a time, the earliest first and those without one last. */
function earliest(field: "dueDate" | "dueTime", at: Date | null): Key {
  const same = { [field]: at };
  return {
    same,
    later: at === null ? null : { OR: [{ [field]: { gt: at } }, { [field]: null }] },
  };
}

/** The most pressing first. */
function mostPressing(priority: TaskPriority): Key {
  const less = PRIORITIES.slice(0, PRIORITIES.indexOf(priority));
  return { same: { priority }, later: less.length > 0 ? { priority: { in: less } } : null };
}

const isPriority = (text: string): text is TaskPriority =>
  PRIORITIES.some((priority) => priority === text);

/** Open ones by when they are due, the most pressing first on a day. */
const BY_DUE: TaskOrder = {
  orderBy: [
    { dueDate: { sort: "asc", nulls: "last" } },
    { dueTime: { sort: "asc", nulls: "last" } },
    { priority: "desc" },
    { id: "asc" },
  ],
  placeOf: ({ dueDate, dueTime, priority, id }) =>
    ["d", written(dueDate), written(dueTime), priority, id].join("."),
  after: (place) => {
    const parts = new RegExp(`^d\\.${MOMENT}\\.${MOMENT}\\.([a-z]+)\\.${ID}$`).exec(place);
    const [, day = "", time = "", priority = "", id = ""] = parts ?? [];
    if (!parts || !isPriority(priority)) return null;
    return afterPlace<Where>([
      earliest("dueDate", read(day)),
      earliest("dueTime", read(time)),
      mostPressing(priority),
      { same: { id }, later: { id: { gt: id } } },
    ]);
  },
};

/** Closed ones by when they were closed, the last one first. */
const BY_CLOSED: TaskOrder = {
  orderBy: [{ closedAt: "desc" }, { id: "desc" }],
  placeOf: ({ closedAt, id }) => `c.${written(closedAt)}.${id}`,
  after: (place) => {
    const [, moment = "-", id = ""] = new RegExp(`^c\\.${MOMENT}\\.${ID}$`).exec(place) ?? [];
    const closedAt = read(moment);
    if (closedAt === null) return null;
    return afterPlace<Where>([
      { same: { closedAt: during(closedAt) }, later: { closedAt: { lt: closedAt } } },
      { same: { id }, later: { id: { lt: id } } },
    ]);
  },
};

/** All of them by when they were given out, the newest first (an id says it): nothing moves while somebody reads on. */
const BY_AGE: TaskOrder = {
  orderBy: [{ id: "desc" }],
  placeOf: ({ id }) => `a.${id}`,
  after: (place) => {
    const [, id] = new RegExp(`^a\\.${ID}$`).exec(place) ?? [];
    return id === undefined ? null : { id: { lt: id } };
  },
};

function orderOf(state: TaskState): TaskOrder {
  if (state === "closed") return BY_CLOSED;
  return state === "any" ? BY_AGE : BY_DUE;
}

/** The order of the tasks in one state, for a list that isn't read in pages. */
export const taskOrder = (state: TaskState): Prisma.TaskOrderByWithRelationInput[] =>
  orderOf(state).orderBy;

/**
 * One page of tasks, going on after the place the page before ended at.
 *
 *   readTaskPage(query, ({ after, orderBy, take }) => prisma.task.findMany({ where: { AND: [scope, after] }, orderBy, take }))
 */
export async function readTaskPage<Row extends Sorted>(
  query: {
    readonly state: TaskState;
    readonly limit: number;
    readonly cursor?: string | undefined;
  },
  find: (page: {
    readonly after: Where;
    readonly orderBy: Prisma.TaskOrderByWithRelationInput[];
    readonly take: number;
  }) => Promise<Row[]>,
): Promise<{ rows: Row[]; nextCursor: string | null }> {
  const { orderBy, placeOf, after } = orderOf(query.state);
  const rest = query.cursor === undefined ? {} : after(query.cursor);
  if (rest === null)
    throw errors.validation([{ path: "cursor", message: "Not a cursor this list gave" }]);
  // One more than the page holds says whether another page follows.
  const found = await find({ after: rest, orderBy, take: query.limit + 1 });
  const rows = found.slice(0, query.limit);
  const last = found.length > query.limit ? rows.at(-1) : undefined;
  return { rows, nextCursor: last ? placeOf(last) : null };
}
