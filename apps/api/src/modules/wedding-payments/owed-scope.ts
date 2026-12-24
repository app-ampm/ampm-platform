import { billsAcross, milestonesAcross } from "@ampm/policy";

import { anyOf } from "../../db/scoping.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { receivedFrom } from "./invoices.repository.js";

/** Of real weddings alone. */
const LIVE = { deletedAt: null, project: { deletedAt: null, isDemo: false } } as const;

/**
 * The payment milestones a member of the team reads over every wedding (security.md: scope every query): all of
 * them for Finance, Sales and a Super Admin, and their weddings' for a Project Manager. Roles add up.
 *
 * @example
 * prisma.paymentMilestone.findMany({ where: { AND: [milestoneScope(principal), filters] } });
 */
export function milestoneScope(principal: Principal): Prisma.PaymentMilestoneWhereInput {
  const caller = toPolicyPrincipal(principal);
  const { everywhere, onTheirs } = milestonesAcross(caller);
  if (everywhere) return LIVE;
  const theirs = onTheirs ? [{ projectId: { in: [...(caller.projectIds ?? [])] } }] : [];
  return { AND: [LIVE, anyOf(theirs)] };
}

/** The same for the bills of hotels and vendors, each side for those who read it. */
export function billScope(principal: Principal): Prisma.InvoiceWhereInput {
  const caller = toPolicyPrincipal(principal);
  const { everywhere, onTheirs } = billsAcross(caller);
  const parts: Prisma.InvoiceWhereInput[] = [
    ...(everywhere.length > 0 ? [{ direction: { in: everywhere.map(receivedFrom) } }] : []),
    ...(onTheirs.length > 0
      ? [
          {
            projectId: { in: [...(caller.projectIds ?? [])] },
            direction: { in: onTheirs.map(receivedFrom) },
          },
        ]
      : []),
  ];
  return { AND: [LIVE, anyOf(parts)] };
}
