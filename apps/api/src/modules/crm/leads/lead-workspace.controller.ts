import { Controller, Get, HttpCode, Post } from "@nestjs/common";
import {
  leadBulkAssignRequest,
  type LeadBulkAssignRequest,
  type LeadBulkAssignResponse,
  type LeadQuestionnaireTemplate,
  type LeadSourceList,
} from "@ampm/core";

import { ZodBody } from "../../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../../policy/decorators.js";
import { type Principal, staffId } from "../../../policy/principal.types.js";
import { LeadWorkspaceService } from "./lead-workspace.service.js";

/**
 * The Sales workspace's board tools (TW-10/TW-11, D-234): lead sources and the questionnaire template
 * for every role that reads leads; bulk assign for the roles that edit them.
 */
@Controller("crm")
export class LeadWorkspaceController {
  constructor(private readonly workspace: LeadWorkspaceService) {}

  @Get("lead-sources")
  @RequirePermission("crm.leads.read")
  sources(): Promise<LeadSourceList> {
    return this.workspace.sources();
  }

  @Get("lead-questionnaire")
  @RequirePermission("crm.leads.read")
  questionnaire(): Promise<LeadQuestionnaireTemplate> {
    return this.workspace.questionnaire();
  }

  @Post("leads/bulk-assign")
  @HttpCode(200)
  @RequirePermission("crm.leads.update")
  @SelfAudited()
  bulkAssign(
    @ZodBody(leadBulkAssignRequest) body: LeadBulkAssignRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<LeadBulkAssignResponse> {
    return this.workspace.bulkAssign(body, staffId(principal));
  }
}
