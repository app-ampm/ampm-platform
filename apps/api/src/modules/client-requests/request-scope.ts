import { requestReach, type RequestAction } from "@ampm/policy";

import { anyOf } from "../../db/scoping.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";

/** Live requests of real weddings. */
const LIVE = {
  deletedAt: null,
  project: { deletedAt: null, isDemo: false },
} as const satisfies Prisma.ClientRequestWhereInput;

/**
 * The requests a member of the team may read, or do another thing with (security.md: scope every query), the
 * same ones `canRequest` answers for one at a time. To read: everyone's for a Super Admin, Sales and Finance,
 * those about a hotel for the Hotel team, and their weddings' for those who work on weddings. Roles add up.
 *
 * @example
 * prisma.clientRequest.findMany({ where: { AND: [requestScope(principal), filters] } });
 */
export function requestScope(
  principal: Principal,
  action: RequestAction = "read",
): Prisma.ClientRequestWhereInput {
  const caller = toPolicyPrincipal(principal);
  const reach = requestReach(caller, action);
  if (reach.all) return LIVE;
  const parts: Prisma.ClientRequestWhereInput[] = [];
  if (reach.aboutHotels) parts.push({ topic: "hotel" });
  if (reach.onTheirWeddings) parts.push({ projectId: { in: [...(caller.projectIds ?? [])] } });
  return { AND: [LIVE, anyOf(parts)] };
}
