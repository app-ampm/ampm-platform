import { Controller, Get, HttpCode, Post } from "@nestjs/common";
import {
  proposalCommentCreate,
  proposalCommentListQuery,
  uuid,
  type DocumentLinkView,
  type ProposalCommentCreate,
  type ProposalCommentListQuery,
  type ProposalCommentPage,
  type ProposalCommentView,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS, CLIENT_WRITES } from "../../common/rate-limit/route-limits.js";
import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import {
  AuditExempt,
  CallerChecked,
  CurrentPrincipal,
  FAMILY,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { ProposalCommentsService } from "./proposal-comments.service.js";
import { ProposalDocumentService } from "./proposal-document.service.js";

/**
 * The client side of a proposal's own resources (CP-10, W5 slice 5d, D-228): its comment thread and its
 * document. Authenticated but not permission-keyed, like the proposal itself: the services gate on the
 * `hotel_assistance` entitlement and the caller's own shared proposal, answering 404 to everyone else.
 */
@Controller("consultancy/proposals/:proposalId")
@RateLimit(CLIENT_READS)
@CallerChecked("the proposal is looked for on the caller's own account", FAMILY)
export class ProposalThreadClientController {
  constructor(
    private readonly comments: ProposalCommentsService,
    private readonly documents: ProposalDocumentService,
  ) {}

  @Get("comments")
  list(
    @ZodParams(z.object({ proposalId: uuid })) params: { proposalId: string },
    @ZodQuery(proposalCommentListQuery) query: ProposalCommentListQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ProposalCommentPage> {
    return this.comments.listOwn(principal, params.proposalId, query);
  }

  @Post("comments")
  @HttpCode(201)
  @RateLimit(CLIENT_WRITES)
  @AuditExempt("a comment is its own append-only record: who wrote it, when, and what it says")
  add(
    @ZodParams(z.object({ proposalId: uuid })) params: { proposalId: string },
    @ZodBody(proposalCommentCreate) body: ProposalCommentCreate,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ProposalCommentView> {
    return this.comments.addOwn(principal, params.proposalId, body.body);
  }

  @Post("document/link")
  @HttpCode(201)
  @RateLimit(CLIENT_WRITES)
  @SelfAudited()
  documentLink(
    @ZodParams(z.object({ proposalId: uuid })) params: { proposalId: string },
    @CurrentPrincipal() principal: Principal,
  ): Promise<DocumentLinkView> {
    return this.documents.clientLink(principal, params.proposalId);
  }
}
