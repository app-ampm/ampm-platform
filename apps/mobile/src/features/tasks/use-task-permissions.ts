import { isFeatureOn, staffPolicyPrincipal, useMe } from "@ampm/api-client";
import { WEDDINGS_FEATURE, type MeResponse, type TaskSummary } from "@ampm/core";
import { budgetReach, can, canTask, taskReach, type PolicyPrincipal } from "@ampm/policy";

import { openTaskMoves, peopleOf, type TaskVerb } from "./task-moves";

const LINKS = "tasks.task_dependencies";
const READ_WEDDING = "projects.wedding_projects.read";

/** What the person may do with one task. */
export interface TaskRights {
  /** Change what it says, who does it and its steps; never on one that is closed. */
  readonly canEdit: boolean;
  /** Keep a file with it, one that is closed too: the receipt often comes after. */
  readonly canAddFile: boolean;
  readonly canOpenWedding: boolean;
  /** Read the whole of its wedding's budget, and so what a change of it came to (D-327). */
  readonly readsBudget: boolean;
  readonly canAddLink: boolean;
  readonly canRemoveLink: boolean;
  /** Take off a file somebody else added. */
  readonly canRemoveAnyFile: boolean;
  readonly moves: readonly TaskVerb[];
}

export interface TaskPermissions {
  /** Known to be switched off with the weddings, so nobody has any; false until `/me` answers. */
  readonly isOff: boolean;
  readonly userId: string | undefined;
  readonly canCreate: boolean;
  /** Whether they look after other people's tasks, so the board opens on everyone's. */
  readonly looksAfterOthers: boolean;
  /** Whether they read every task of a wedding; someone in Finance, say, reads only their own of it. */
  readonly readsAllOf: (projectId: string) => boolean;
  readonly rightsOn: (task: TaskSummaryRights) => TaskRights;
}

export type TaskSummaryRights = Pick<
  TaskSummary,
  "status" | "owner" | "createdById" | "wedding" | "waitingFor" | "closedAt"
>;

/** The person as the policy engine weighs them among the tasks, with the weddings they are on. */
function principalOf(me: MeResponse | undefined): PolicyPrincipal | null {
  const principal = me ? staffPolicyPrincipal(me) : null;
  if (!me || !principal) return null;
  return { ...principal, projectIds: me.memberships.map(({ projectId }) => projectId) };
}

/** Somebody else's task on a wedding: who may read it reads them all. */
const somebodyElses = (projectId: string) => ({ projectId, ownerId: "", creatorId: null });

const NO_RIGHTS: TaskRights = {
  canEdit: false,
  canAddFile: false,
  canOpenWedding: false,
  readsBudget: false,
  canAddLink: false,
  canRemoveLink: false,
  canRemoveAnyFile: false,
  moves: [],
};

/**
 * What the person may do with the tasks (permission-matrix §5.13, §7), asked of the rules the server itself
 * uses. Hiding a button is a convenience; the server decides.
 *
 *   const { canCreate, rightsOn } = useTaskPermissions();
 *   const { canEdit, moves } = rightsOn(task);
 */
export function useTaskPermissions(): TaskPermissions {
  const me = useMe().data;
  const isOn = isFeatureOn(me, WEDDINGS_FEATURE);
  const principal = isOn ? principalOf(me) : null;
  const reaches = (action: "create" | "delete"): boolean => {
    if (!principal) return false;
    const { own, onTheirWeddings } = taskReach(principal, action);
    return own || (onTheirWeddings && (principal.projectIds?.length ?? 0) > 0);
  };
  const rightsOn = (task: TaskSummaryRights): TaskRights => {
    if (!principal) return NO_RIGHTS;
    const people = peopleOf(task);
    const target = { projectId: task.wedding?.id };
    const mayChange = canTask(principal, "update", people);
    const canEdit = task.closedAt === null && mayChange;
    const mayLink = (action: "create" | "delete") =>
      canEdit && task.wedding !== null && can(principal, `${LINKS}.${action}`, target);
    return {
      canEdit,
      canAddFile: mayChange,
      canOpenWedding: task.wedding !== null && can(principal, READ_WEDDING, target),
      readsBudget: task.wedding !== null && budgetReach(principal, "read", task.wedding.id).all,
      canAddLink: mayLink("create"),
      canRemoveLink: mayLink("delete"),
      canRemoveAnyFile: canTask(principal, "delete", people),
      moves: openTaskMoves(principal, task),
    };
  };
  return {
    isOff: me !== undefined && !isOn,
    userId: me?.principal.userId,
    canCreate: reaches("create"),
    looksAfterOthers: reaches("delete"),
    readsAllOf: (projectId) =>
      principal !== null && canTask(principal, "read", somebodyElses(projectId)),
    rightsOn,
  };
}
