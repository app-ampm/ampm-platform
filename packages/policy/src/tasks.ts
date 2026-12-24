import { decide, type PolicyPrincipal } from "./engine";
import { canTransition } from "./transitions";

/** What may be done with a task's record; where it stands is moved with `canMoveTask`. */
export type TaskAction = "read" | "create" | "update" | "delete";

/** What decides who reaches a task: its wedding, if it is on one, who does it, and who gave it out. */
export interface TaskPeople {
  readonly projectId: string | null;
  readonly ownerId: string;
  readonly creatorId: string | null;
}

/** How far a member of staff reaches among the tasks (permission-matrix §5.13), for one action. */
export interface TaskReach {
  /** Every task there is. */
  readonly all: boolean;
  /** Every task of the weddings they are on. */
  readonly onTheirWeddings: boolean;
  /** Their own, those they do and those they gave out, whichever wedding each is on. */
  readonly own: boolean;
  /**
   * Their own that are on no wedding (§4: someone on no wedding still sees their own tasks). Those of a
   * wedding they have left go with it (AC-06.5), so a grant on their weddings alone gives them these only.
   */
  readonly ownOnNoWedding: boolean;
}

const NOWHERE: TaskReach = {
  all: false,
  onTheirWeddings: false,
  own: false,
  ownOnNoWedding: false,
};

/** Stands for a wedding they are on, to ask what being on one gives. */
const THEIR_WEDDING = "a-wedding-they-are-on";

/**
 * How far this person reaches among the tasks for an action, every role they hold taken together: what the
 * API narrows its lists by, and what `canTask` decides one task with.
 *
 * @example
 * taskReach({ type: "staff", userId, roles: ["PM"] }, "read");
 * // { all: false, onTheirWeddings: true, own: false, ownOnNoWedding: true }
 */
export function taskReach(principal: PolicyPrincipal, action: TaskAction): TaskReach {
  const { type, userId } = principal;
  if (type !== "staff" || userId === undefined) return NOWHERE;
  const key = `tasks.tasks.${action}`;
  const member = { ...principal, projectIds: [THEIR_WEDDING] };
  const all = decide(principal, key).allowed;
  const own = all || decide(principal, key, { ownerId: userId }).allowed;
  const onTheirWeddings = all || decide(member, key, { projectId: THEIR_WEDDING }).allowed;
  return { all, onTheirWeddings, own, ownOnNoWedding: own || onTheirWeddings };
}

/**
 * Whether this person may do this with this task. The API asks it before every write and the app before it
 * offers one, so the two never disagree.
 *
 * @example
 * canTask(principal, "update", { projectId, ownerId: task.owner.id, creatorId: task.createdById });
 */
export function canTask(principal: PolicyPrincipal, action: TaskAction, task: TaskPeople): boolean {
  const reach = taskReach(principal, action);
  const { projectId, ownerId, creatorId } = task;
  const isTheirs = principal.userId === ownerId || principal.userId === creatorId;
  if (reach.all || (reach.own && isTheirs)) return true;
  if (projectId === null) return reach.ownOnNoWedding && isTheirs;
  return reach.onTheirWeddings && principal.projectIds?.includes(projectId) === true;
}

/**
 * Whether this person may move a task from one status to another (permission-matrix §7): whoever does it, the
 * Project Manager of its wedding and a Super Admin; to cancel it, whoever gave it out in place of whoever
 * does it. One who has left its wedding moves nothing there.
 *
 * @example
 * canMoveTask(principal, task, "in_progress", "completed"); // true for its owner
 */
export function canMoveTask(
  principal: PolicyPrincipal,
  task: TaskPeople,
  from: string,
  to: string,
): boolean {
  if (!canTask(principal, "read", task)) return false;
  const context = {
    projectId: task.projectId ?? undefined,
    ownerId: task.ownerId,
    creatorId: task.creatorId ?? undefined,
  };
  return canTransition(principal, "task", from, to, context) !== null;
}
