import { Controller, Get, HttpCode, Post, Req } from "@nestjs/common";
import {
  MAX_DOCUMENT_UPLOAD_BYTES,
  proposalCommentCreate,
  proposalCommentListQuery,
  uuid,
  type DocumentLinkView,
  type HotelProposalInternalView,
  type ProposalApproval,
  type ProposalCommentCreate,
  type ProposalCommentListQuery,
  type ProposalCommentPage,
  type ProposalCommentView,
} from "@ampm/core";
import type { Request } from "express";
import { z } from "zod";

import { octetStreamBody, readBoundedBody } from "../../common/bounded-body.js";
import type { Access } from "../../common/request-context.js";
import { UploadRoute } from "../../common/upload-slot/upload-route.decorator.js";
import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import {
  AuditExempt,
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { ProposalCommentsService } from "./proposal-comments.service.js";
import { ProposalDocumentService } from "./proposal-document.service.js";
import { ProposalsService } from "./proposals.service.js";

/**
 * The staff side of a proposal's own resources (CP-10, W5 slice 5d, D-228). The guard admits whoever reads
 * proposals and carries their scope; the comment routes then need the client-visible-replies row, which
 * the service decides on the proposal's wedding and its hotel subject. The document is attached with the
 * proposal's update grant, to a draft only, and read through a minted 15-minute link.
 */
@Controller("consultancy-admin/proposals/:proposalId")
export class ProposalThreadController {
  constructor(
    private readonly comments: ProposalCommentsService,
    private readonly documents: ProposalDocumentService,
    private readonly proposals: ProposalsService,
  ) {}

  /** What the wedding's family was asked about this version, and their answer (D-317); null for no wedding. */
  @Get("approval")
  @RequirePermission("consultancy.proposals.read")
  approval(
    @ZodParams(z.object({ proposalId: uuid })) params: { proposalId: string },
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ProposalApproval> {
    return this.proposals.approval(principal, access, params.proposalId);
  }

  @Get("comments")
  @RequirePermission("consultancy.proposals.read")
  list(
    @ZodParams(z.object({ proposalId: uuid })) params: { proposalId: string },
    @ZodQuery(proposalCommentListQuery) query: ProposalCommentListQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ProposalCommentPage> {
    return this.comments.listStaff(principal, access, params.proposalId, query);
  }

  @Post("comments")
  @HttpCode(201)
  @RequirePermission("consultancy.proposals.read")
  @AuditExempt("a comment is its own append-only record: who wrote it, when, and what it says")
  add(
    @ZodParams(z.object({ proposalId: uuid })) params: { proposalId: string },
    @ZodBody(proposalCommentCreate) body: ProposalCommentCreate,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ProposalCommentView> {
    return this.comments.addStaff(principal, access, params.proposalId, body.body);
  }

  // The raw file bytes are the request body (application/octet-stream), read here, after the guards
  // and in an upload slot (D-187); content, not extension, decides type.
  @Post("document")
  @HttpCode(200)
  @RequirePermission("consultancy.proposals.update")
  @UploadRoute()
  @SelfAudited()
  async attachDocument(
    @ZodParams(z.object({ proposalId: uuid })) params: { proposalId: string },
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HotelProposalInternalView> {
    const bytes = await readBoundedBody(req, octetStreamBody(MAX_DOCUMENT_UPLOAD_BYTES));
    return this.documents.attach(principal, access, params.proposalId, bytes);
  }

  @Post("document/link")
  @HttpCode(201)
  @RequirePermission("consultancy.proposals.read")
  @SelfAudited()
  documentLink(
    @ZodParams(z.object({ proposalId: uuid })) params: { proposalId: string },
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DocumentLinkView> {
    return this.documents.staffLink(principal, access, params.proposalId);
  }
}
