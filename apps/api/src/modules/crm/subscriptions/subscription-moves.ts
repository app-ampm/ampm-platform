import { errors } from "@ampm/core";
import { canTransition } from "@ampm/policy";

import type { SubscriptionStatus } from "../../../generated/prisma/client.js";
import { toPolicyPrincipal, type Principal } from "../../../policy/principal.types.js";

/**
 * Refuses a subscription status move that permission-matrix §7 does not give this principal (D-202):
 * the System on a captured payment, at the notice window and at the term end; FA, SM or SA when they
 * record a manual payment. Every path that changes a subscription's status calls this first, so the
 * matrix, not the service, decides who moves a subscription. A missing principal moves nothing.
 *
 * @example
 * assertSubscriptionMove(requestContext.principal(), "pending_payment", "active");
 */
export function assertSubscriptionMove(
  principal: Principal | null,
  from: SubscriptionStatus,
  to: SubscriptionStatus,
): void {
  if (principal && canTransition(toPolicyPrincipal(principal), "subscription", from, to)) return;
  throw errors.forbidden(`You cannot move this subscription from ${from} to ${to}`);
}
