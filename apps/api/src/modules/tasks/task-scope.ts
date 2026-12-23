import { taskReach } from "@ampm/policy";

import type { Prisma } from "../../generated/prisma/client.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";

/** Live tasks of real weddings, and those on none. */
const LIVE: Prisma.TaskWhereInput = {
  deletedAt: null,
  OR: [{ projectId: null }, { project: { deletedAt: null, isDemo: false } }],
};

/** The tasks a person does, or gave out. */
const theirs = (userId: string): Prisma.TaskWhereInput => ({
  OR: [{ ownerUserId: userId }, { createdBy: userId }],
});

/**
 * The tasks a person may read (security.md: scope every query), the same ones `canTask` answers for one at a
 * time: everyone's for a Super Admin, their weddings' for those who work on weddings, and their own. Roles
 * add up, which one scope from the guard could not say.
 *
 * @example
 * prisma.task.findMany({ where: { AND: [taskScope(principal), filters] } });
 */
export function taskScope(principal: Principal): Prisma.TaskWhereInput {
  const caller = toPolicyPrincipal(principal);
  const reach = taskReach(caller, "read");
  if (reach.all) return LIVE;
  const { userId, projectIds = [] } = caller;
  const parts: Prisma.TaskWhereInput[] = [];
  if (userId !== undefined && reach.own) parts.push(theirs(userId));
  else if (userId !== undefined && reach.ownOnNoWedding) {
    parts.push({ projectId: null, ...theirs(userId) });
  }
  if (reach.onTheirWeddings) parts.push({ projectId: { in: [...projectIds] } });
  // With no part at all, `OR: []` finds nothing.
  return { AND: [LIVE, { OR: parts }] };
}
