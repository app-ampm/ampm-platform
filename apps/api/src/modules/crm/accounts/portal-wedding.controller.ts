import { Controller, Get, Put } from "@nestjs/common";
import {
  weddingDetailsRequest,
  type WeddingDetailsRequest,
  type WeddingDetailsView,
} from "@ampm/core";

import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS, CLIENT_WRITES } from "../../../common/rate-limit/route-limits.js";
import { ZodBody } from "../../../common/zod.js";
import {
  CallerChecked,
  CurrentPrincipal,
  FAMILY,
  SelfAudited,
} from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { PortalWeddingService } from "./portal-wedding.service.js";

/**
 * The client's "Your wedding" step (CP-11, Q2, D-218): read and confirm the wedding details on their
 * own account. Authenticated but not permission-keyed, like the rest of the portal: the service scopes
 * to the caller's account and answers 404 to everyone else. Not entitlement-gated: it comes before the
 * first payment.
 */
@Controller("crm/portal")
@RateLimit(CLIENT_READS)
@CallerChecked("a client, about the wedding on their own account", FAMILY)
export class PortalWeddingController {
  constructor(private readonly wedding: PortalWeddingService) {}

  @Get("wedding")
  get(@CurrentPrincipal() principal: Principal): Promise<WeddingDetailsView> {
    return this.wedding.get(principal);
  }

  @Put("wedding")
  @RateLimit(CLIENT_WRITES)
  @SelfAudited()
  confirm(
    @ZodBody(weddingDetailsRequest) body: WeddingDetailsRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<WeddingDetailsView> {
    return this.wedding.confirm(principal, body);
  }
}
