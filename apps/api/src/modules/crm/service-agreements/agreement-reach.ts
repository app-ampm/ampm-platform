import type { Access } from "../../../common/request-context.js";
import { recordScope } from "../../../db/scoping.js";
import type { Prisma, ServiceCategory } from "../../../generated/prisma/client.js";
import type { Principal } from "../../../policy/principal.types.js";

/**
 * For `@RequirePermission` on every agreement route: the Hotel team's grant, limited to hotel services,
 * passes there, because what follows narrows to `reachedCategory`.
 */
export const HOTEL_SERVICES = { subject: "hotel" } as const;

/**
 * The one category of service the caller's grant reaches, or null when it reaches them all. A grant
 * limited to a subject (the Hotel team's "CRU hotel services", permission-matrix §5.2 row 159) reaches the
 * category that subject stands for; a subject with none is a route declared wrong, so it stops here
 * rather than reaching everything.
 *
 * @example
 * reachedCategory({ key, scope: "all", subject: "hotel" }); // "hotel_assistance"
 */
export function reachedCategory(access: Access): ServiceCategory | null {
  if (access.subject === undefined) return null;
  if (access.subject === "hotel") return "hotel_assistance";
  throw new Error(`No service category stands for the subject ${access.subject}`);
}

/** The agreements the caller reaches, as a filter: the grant's scope, and its one category if limited. */
export function agreementReach(
  principal: Principal,
  access: Access,
): Prisma.ServiceAgreementWhereInput {
  const category = reachedCategory(access);
  const { where } = recordScope(principal, access.scope);
  return category ? { ...where, serviceType: { category } } : where;
}
