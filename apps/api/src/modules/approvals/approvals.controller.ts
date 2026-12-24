import { Controller, Get, HttpCode, Patch, Post, Req, UseGuards } from "@nestjs/common";
import {
  approvalListQuery,
  approvalOnBehalfRequest,
  approvalUpdateRequest,
  MAX_DOCUMENT_UPLOAD_BYTES,
  uuid,
  type ApprovalEvidence,
  type ApprovalListQuery,
  type ApprovalOnBehalfRequest,
  type ApprovalUpdateRequest,
  type DocumentLinkView,
  type StaffApproval,
  type StaffApprovalList,
} from "@ampm/core";
import type { Request } from "express";
import { z } from "zod";

import { octetStreamBody, readBoundedBody } from "../../common/bounded-body.js";
import type { Access } from "../../common/request-context.js";
import { UploadRoute } from "../../common/upload-slot/upload-route.decorator.js";
import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { ApprovalsService } from "./approvals.service.js";

const approvalParam = z.object({ approvalId: uuid });
const evidenceParam = z.object({ approvalId: uuid, documentId: uuid });

type ApprovalParam = z.infer<typeof approvalParam>;

const ON_BEHALF = "approvals.decisions.create_on_behalf";
/** An approval is found by its own id or in a list, so the service keeps an assigned grant to its weddings. */
const ACROSS = { acrossProjects: true } as const;

/**
 * The team's approvals (TW-43), behind the `weddings` switch (permission-matrix §5.9): the Super Admin's
 * across every wedding, a Project Manager's on their own. Asking is not here: a record is sent for approval
 * by the screen that owns it.
 */
@Controller("approvals-admin/approvals")
@UseGuards(WeddingsFeatureGuard)
export class ApprovalsController {
  constructor(private readonly approvals: ApprovalsService) {}

  @Get()
  @RequirePermission("creative.approvals.read", ACROSS)
  list(
    @ZodQuery(approvalListQuery) query: ApprovalListQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<StaffApprovalList> {
    return this.approvals.list(principal, access, query);
  }

  @Get(":approvalId")
  @RequirePermission("creative.approvals.read", ACROSS)
  get(
    @ZodParams(approvalParam) { approvalId }: ApprovalParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<StaffApproval> {
    return this.approvals.get(principal, access, approvalId);
  }

  @Patch(":approvalId")
  @RequirePermission("creative.approvals.update", ACROSS)
  @SelfAudited()
  update(
    @ZodParams(approvalParam) { approvalId }: ApprovalParam,
    @ZodBody(approvalUpdateRequest) body: ApprovalUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<StaffApproval> {
    return this.approvals.update(principal, access, approvalId, body);
  }

  /** Writes down an answer one of the family gave on a call or in a message (AC-06.6). */
  @Post(":approvalId/decision")
  @HttpCode(200)
  @RequirePermission(ON_BEHALF, ACROSS)
  @SelfAudited()
  recordAnswer(
    @ZodParams(approvalParam) { approvalId }: ApprovalParam,
    @ZodBody(approvalOnBehalfRequest) body: ApprovalOnBehalfRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<StaffApproval> {
    return this.approvals.recordAnswer(principal, access, approvalId, body);
  }

  // The raw file bytes are the request body (application/octet-stream), read here, after the guards
  // and in an upload slot (D-187); content, not extension, decides type.
  @Post(":approvalId/evidence")
  @HttpCode(201)
  @RequirePermission(ON_BEHALF, ACROSS)
  @UploadRoute()
  @SelfAudited()
  async addEvidence(
    @ZodParams(approvalParam) { approvalId }: ApprovalParam,
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ApprovalEvidence> {
    const bytes = await readBoundedBody(req, octetStreamBody(MAX_DOCUMENT_UPLOAD_BYTES));
    return this.approvals.addEvidence(principal, access, approvalId, bytes);
  }

  @Post(":approvalId/evidence/:documentId/link")
  @HttpCode(201)
  @RequirePermission("creative.approvals.read", ACROSS)
  @SelfAudited()
  evidenceLink(
    @ZodParams(evidenceParam) { approvalId, documentId }: z.infer<typeof evidenceParam>,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DocumentLinkView> {
    return this.approvals.evidenceLink(principal, access, approvalId, documentId);
  }
}
