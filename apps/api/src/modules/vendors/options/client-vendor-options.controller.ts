import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  proposalCommentCreate,
  proposalCommentListQuery,
  uuid,
  vendorDecisionRequest,
  vendorNoneRequest,
  type ClientVendorOption,
  type ClientVendorOptionList,
  type ClientVendorWork,
  type ProposalCommentCreate,
  type ProposalCommentListQuery,
  type ProposalCommentPage,
  type ProposalCommentView,
  type VendorDecisionRequest,
  type VendorNoneRequest,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS, CLIENT_WRITES } from "../../../common/rate-limit/route-limits.js";
import { ZodBody, ZodParams, ZodQuery } from "../../../common/zod.js";
import {
  AuditExempt,
  CallerChecked,
  CurrentPrincipal,
  FAMILY,
  SelfAudited,
} from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../../policy/weddings-feature.guard.js";
import { ClientVendorOptionsService } from "./client-vendor-options.service.js";
import { VendorConversations } from "./vendor-conversations.service.js";

const projectParam = z.object({ projectId: uuid });
const optionParam = z.object({ projectId: uuid, optionId: uuid });
type OptionParam = z.infer<typeof optionParam>;

/**
 * The family's vendors (CP-26), and what it says with AMPM about each (CP-27), behind the `weddings` switch. Not
 * permission-keyed, like the rest of the portal: the service answers for the caller's own wedding and 404s everyone
 * else.
 */
@Controller("projects/weddings/:projectId/vendors")
@UseGuards(WeddingsFeatureGuard)
@RateLimit(CLIENT_READS)
@CallerChecked(
  "requireOwn finds the wedding among the caller's own, before anything of it is read",
  FAMILY,
)
export class ClientVendorOptionsController {
  constructor(
    private readonly options: ClientVendorOptionsService,
    private readonly conversations: VendorConversations,
  ) {}

  @Get()
  list(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientVendorOptionList> {
    return this.options.list(principal, projectId);
  }

  /** None of these: the ones named are turned down together. */
  @Post("none")
  @HttpCode(200)
  @RateLimit(CLIENT_WRITES)
  @SelfAudited()
  none(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @ZodBody(vendorNoneRequest) body: VendorNoneRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientVendorOptionList> {
    return this.options.none(principal, projectId, body);
  }

  @Get(":optionId/work")
  work(
    @ZodParams(optionParam) at: OptionParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientVendorWork> {
    return this.options.work(principal, at);
  }

  @Get(":optionId/comments")
  comments(
    @ZodParams(optionParam) at: OptionParam,
    @ZodQuery(proposalCommentListQuery) query: ProposalCommentListQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ProposalCommentPage> {
    return this.conversations.listOwn(principal, at, query);
  }

  @Post(":optionId/comments")
  @HttpCode(201)
  @RateLimit(CLIENT_WRITES)
  @AuditExempt("a comment is its own append-only record: who wrote it, when, and what it says")
  comment(
    @ZodParams(optionParam) at: OptionParam,
    @ZodBody(proposalCommentCreate) { body }: ProposalCommentCreate,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ProposalCommentView> {
    return this.conversations.addOwn(principal, at, body);
  }

  @Post(":optionId/decision")
  @HttpCode(200)
  @RateLimit(CLIENT_WRITES)
  @SelfAudited()
  decide(
    @ZodParams(optionParam) at: OptionParam,
    @ZodBody(vendorDecisionRequest) body: VendorDecisionRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientVendorOption> {
    return this.options.decide(principal, at, body);
  }
}
