import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  approvalDecisionRequest,
  approvalListQuery,
  uuid,
  type ApprovalCounts,
  type ApprovalDecisionRequest,
  type ApprovalListQuery,
  type ClientApproval,
  type ClientApprovalList,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS, CLIENT_WRITES } from "../../common/rate-limit/route-limits.js";
import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import { CallerChecked, CurrentPrincipal, FAMILY, SelfAudited } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { ClientApprovalsService } from "./client-approvals.service.js";

const approvalParam = z.object({ approvalId: uuid });

/**
 * The family's approvals (CP-35), behind the same switch as the team's. Not permission-keyed, like the rest
 * of the portal: the service answers for the caller's own weddings and 404s everyone else.
 */
@Controller("approvals")
@UseGuards(WeddingsFeatureGuard)
@RateLimit(CLIENT_READS)
@CallerChecked(
  "every read and answer is looked for among the weddings the caller belongs to",
  FAMILY,
)
export class ClientApprovalsController {
  constructor(private readonly approvals: ClientApprovalsService) {}

  @Get()
  list(
    @ZodQuery(approvalListQuery) query: ApprovalListQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientApprovalList> {
    return this.approvals.list(principal, query);
  }

  /** Declared before `:approvalId`, so "counts" is never read as an id. */
  @Get("counts")
  counts(@CurrentPrincipal() principal: Principal): Promise<ApprovalCounts> {
    return this.approvals.counts(principal);
  }

  @Get(":approvalId")
  get(
    @ZodParams(approvalParam) { approvalId }: z.infer<typeof approvalParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientApproval> {
    return this.approvals.get(principal, approvalId);
  }

  @Post(":approvalId/decision")
  @HttpCode(200)
  @RateLimit(CLIENT_WRITES)
  @SelfAudited()
  decide(
    @ZodParams(approvalParam) { approvalId }: z.infer<typeof approvalParam>,
    @ZodBody(approvalDecisionRequest) body: ApprovalDecisionRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientApproval> {
    return this.approvals.decide(principal, approvalId, body);
  }
}
