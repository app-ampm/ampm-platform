import { Controller, Get } from "@nestjs/common";
import type { PortalPaymentList, PortalPlan } from "@ampm/core";

import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS } from "../../../common/rate-limit/route-limits.js";
import { CallerChecked, CurrentPrincipal, FAMILY } from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { PortalPlanService } from "./portal-plan.service.js";

/**
 * The client's own plan and payment history (CP-01's plan card, CP-11, D-217). Authenticated but not
 * permission-keyed, like the rest of the portal: the service scopes to the caller's own account and
 * answers 404 to everyone else. Reads only; nothing here is gated on an entitlement, so an expired
 * client still sees when their plan ended and what they paid.
 */
@Controller("crm/portal")
@RateLimit(CLIENT_READS)
@CallerChecked("a client, about the plan and payments of their own account", FAMILY)
export class PortalPlanController {
  constructor(private readonly portalPlan: PortalPlanService) {}

  @Get("plan")
  plan(@CurrentPrincipal() principal: Principal): Promise<PortalPlan> {
    return this.portalPlan.plan(principal);
  }

  @Get("payments")
  payments(@CurrentPrincipal() principal: Principal): Promise<PortalPaymentList> {
    return this.portalPlan.payments(principal);
  }
}
