import { taskPriority, type TaskState } from "@ampm/core";

import { byDay, byId, byMoment, byWord, thenBy, type Order } from "../../db/list-page.js";
import type { Prisma } from "../../generated/prisma/client.js";

/** What a task is sorted by. */
type Sorted = Pick<
  Prisma.TaskGetPayload<object>,
  "id" | "dueDate" | "dueTime" | "priority" | "closedAt"
>;

/** What has no day, or no time on its day, comes after what has. */
const LAST = { nulls: "last" } as const;

/** Open ones by when they are due, the most pressing first on a day. */
const BY_DUE = thenBy(
  byDay("dueDate", "asc", LAST),
  thenBy(
    byDay("dueTime", "asc", LAST),
    thenBy(byWord("priority", taskPriority.options, "desc"), byId("asc")),
  ),
);

/** Closed ones by when they were closed, the last one first. */
const BY_CLOSED = thenBy(byMoment("closedAt", "desc"), byId("desc"));

/** All of them by when they were given out, the newest first (an id says it): nothing moves while somebody reads on. */
const BY_AGE = byId("desc");

/** The order of the tasks in one state. */
export function taskOrder(state: TaskState): Order<Sorted> {
  if (state === "closed") return BY_CLOSED;
  return state === "any" ? BY_AGE : BY_DUE;
}
