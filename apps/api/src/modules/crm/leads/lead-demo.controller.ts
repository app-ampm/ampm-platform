import { Controller, Get, HttpCode, Post } from "@nestjs/common";
import {
  leadDemoGrantRequest,
  uuid,
  type LeadDemoGrantRequest,
  type LeadDemoResponse,
} from "@ampm/core";
import { z } from "zod";

import { ZodBody, ZodParams } from "../../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../../policy/decorators.js";
import { type Principal, staffId } from "../../../policy/principal.types.js";
import { LeadDemoService } from "./lead-demo.service.js";

const leadParam = z.object({ leadId: uuid });

/**
 * A lead's demo access (TW-11, Flow 1, D-205). Granting creates a demo account, so it is guarded by
 * `crm.accounts.create`; revoking changes one, `crm.accounts.update` (SA and SM hold both, permission
 * matrix §5.2). The service writes the precise audit (`@SelfAudited`).
 */
@Controller("crm")
export class LeadDemoController {
  constructor(private readonly demos: LeadDemoService) {}

  @Get("leads/:leadId/demo")
  @RequirePermission("crm.leads.read")
  get(@ZodParams(leadParam) params: { leadId: string }): Promise<LeadDemoResponse> {
    return this.demos.get(params.leadId);
  }

  @Post("leads/:leadId/demo")
  @RequirePermission("crm.accounts.create")
  @SelfAudited()
  @HttpCode(200)
  grant(
    @ZodParams(leadParam) params: { leadId: string },
    @ZodBody(leadDemoGrantRequest) body: LeadDemoGrantRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<LeadDemoResponse> {
    return this.demos.grant(params.leadId, body, staffId(principal));
  }

  @Post("leads/:leadId/demo/revoke")
  @RequirePermission("crm.accounts.update")
  @SelfAudited()
  @HttpCode(200)
  revoke(
    @ZodParams(leadParam) params: { leadId: string },
    @CurrentPrincipal() principal: Principal,
  ): Promise<LeadDemoResponse> {
    return this.demos.revoke(params.leadId, staffId(principal));
  }
}
