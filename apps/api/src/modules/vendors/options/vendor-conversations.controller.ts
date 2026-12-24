import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  proposalCommentCreate,
  proposalCommentListQuery,
  uuid,
  type ProposalCommentCreate,
  type ProposalCommentListQuery,
  type ProposalCommentPage,
  type ProposalCommentView,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../../common/request-context.js";
import { ZodBody, ZodParams, ZodQuery } from "../../../common/zod.js";
import {
  AuditExempt,
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
} from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../../policy/weddings-feature.guard.js";
import { VENDOR_ASSIGNMENTS } from "../vendor-audience.js";
import { VendorConversations } from "./vendor-conversations.service.js";

const optionParam = z.object({ projectId: uuid, optionId: uuid });
type OptionParam = z.infer<typeof optionParam>;

const HERE = { projectParam: "projectId" } as const;

/**
 * The team's side of what is said with a family about a vendor (TW-38, D-333), behind the `weddings` switch. The guard
 * admits whoever reads the wedding's vendors; the service then asks for the row of client-visible replies, whose
 * limits are the wedding's own team and vendors' threads.
 */
@Controller("projects-admin/weddings/:projectId/vendors/:optionId/comments")
@UseGuards(WeddingsFeatureGuard)
export class VendorConversationsController {
  constructor(private readonly conversations: VendorConversations) {}

  @Get()
  @RequirePermission(`${VENDOR_ASSIGNMENTS}.read`, HERE)
  list(
    @ZodParams(optionParam) at: OptionParam,
    @ZodQuery(proposalCommentListQuery) query: ProposalCommentListQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ProposalCommentPage> {
    return this.conversations.listStaff(principal, access, at, query);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${VENDOR_ASSIGNMENTS}.read`, HERE)
  @AuditExempt("a comment is its own append-only record: who wrote it, when, and what it says")
  add(
    @ZodParams(optionParam) at: OptionParam,
    @ZodBody(proposalCommentCreate) { body }: ProposalCommentCreate,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ProposalCommentView> {
    return this.conversations.addStaff(principal, access, at, body);
  }
}
