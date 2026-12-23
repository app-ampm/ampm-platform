import type { Scope } from "@ampm/policy";

import { recordScope } from "../../db/scoping.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { Principal } from "../../policy/principal.types.js";

/**
 * The weddings a grant reaches (security.md: scope every query). A wedding is its own project, so the
 * membership filter `recordScope` puts on a record's `project_id` is put on the wedding's own id here.
 *
 * @example
 * where: { AND: [weddingsInScope(principal, scope), { status: "live" }] }
 */
export function weddingsInScope(
  principal: Principal,
  scope: Scope,
): Prisma.WeddingProjectWhereInput {
  const { where, isDemo, ownerId } = recordScope(principal, scope);
  return {
    deletedAt: null,
    ...(where.projectId ? { id: where.projectId } : {}),
    ...(isDemo === undefined ? {} : { isDemo }),
    ...(ownerId === undefined ? {} : { projectLeadUserId: ownerId }),
  };
}
