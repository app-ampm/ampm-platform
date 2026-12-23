import { Controller, Get, HttpCode, Patch, Post, Req, UseGuards } from "@nestjs/common";
import {
  MAX_DOCUMENT_UPLOAD_BYTES,
  uuid,
  vendorProposalCreateRequest,
  vendorProposalShareRequest,
  vendorProposalUpdateRequest,
  type DocumentLinkView,
  type VendorProposalCreateRequest,
  type VendorProposalItem,
  type VendorProposalList,
  type VendorProposalPlaces,
  type VendorProposalShareRequest,
  type VendorProposalUpdateRequest,
} from "@ampm/core";
import type { Request } from "express";
import { z } from "zod";

import { octetStreamBody, readBoundedBody } from "../../common/bounded-body.js";
import type { Access } from "../../common/request-context.js";
import { UploadRoute } from "../../common/upload-slot/upload-route.decorator.js";
import { ZodBody, ZodParams } from "../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { VendorProposalFiles } from "./vendor-proposal-files.service.js";
import { VENDOR_PROPOSALS } from "./vendor-proposal-keys.js";
import { VendorProposalSharing } from "./vendor-proposal-sharing.service.js";
import { VendorProposals } from "./vendor-proposals.service.js";

const projectParam = z.object({ projectId: uuid });
const proposalParam = z.object({ projectId: uuid, proposalId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
type ProposalParam = z.infer<typeof proposalParam>;

const HERE = { projectParam: "projectId" } as const;

/**
 * The prices AMPM offers a wedding's family for its vendors (TW-39, permission-matrix §5.8, D-332). The Vendor
 * Coordinator and the Super Admin write and share them, the wedding's Project Manager changes a draft and shares it,
 * and the creative lead and Finance read them. What a version costs AMPM is in the answer of those who may know it
 * and nobody else's. Behind the `weddings` switch.
 */
@Controller("projects-admin/weddings/:projectId/vendor-proposals")
@UseGuards(WeddingsFeatureGuard)
export class VendorProposalsController {
  constructor(
    private readonly proposals: VendorProposals,
    private readonly sharing: VendorProposalSharing,
    private readonly files: VendorProposalFiles,
  ) {}

  @Get()
  @RequirePermission(`${VENDOR_PROPOSALS}.read`, HERE)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorProposalList> {
    return this.proposals.list(principal, access, projectId);
  }

  /** Where in the budget a price can go, for whoever shares one. */
  @Get("places")
  @RequirePermission(`${VENDOR_PROPOSALS}.share`, HERE)
  places(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorProposalPlaces> {
    return this.proposals.places(principal, access, projectId);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${VENDOR_PROPOSALS}.create`, HERE)
  @SelfAudited()
  create(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(vendorProposalCreateRequest) body: VendorProposalCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorProposalItem> {
    return this.proposals.create(principal, access, projectId, body);
  }

  @Patch(":proposalId")
  @RequirePermission(`${VENDOR_PROPOSALS}.update`, HERE)
  @SelfAudited()
  update(
    @ZodParams(proposalParam) at: ProposalParam,
    @ZodBody(vendorProposalUpdateRequest) body: VendorProposalUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorProposalItem> {
    return this.proposals.update(principal, access, at, body);
  }

  @Post(":proposalId/share")
  @HttpCode(200)
  @RequirePermission(`${VENDOR_PROPOSALS}.share`, HERE)
  @SelfAudited()
  share(
    @ZodParams(proposalParam) at: ProposalParam,
    @ZodBody(vendorProposalShareRequest) body: VendorProposalShareRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorProposalItem> {
    return this.sharing.share(principal, access, at, body);
  }

  @Post(":proposalId/withdraw")
  @HttpCode(200)
  @RequirePermission(`${VENDOR_PROPOSALS}.share`, HERE)
  @SelfAudited()
  withdraw(
    @ZodParams(proposalParam) at: ProposalParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorProposalItem> {
    return this.sharing.withdraw(principal, access, at);
  }

  // The file is the raw body, read here, after the guards and in an upload slot (D-187).
  @Post(":proposalId/file")
  @HttpCode(200)
  @RequirePermission(`${VENDOR_PROPOSALS}.update`, HERE)
  @UploadRoute()
  @SelfAudited()
  async attach(
    @ZodParams(proposalParam) at: ProposalParam,
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorProposalItem> {
    const bytes = await readBoundedBody(req, octetStreamBody(MAX_DOCUMENT_UPLOAD_BYTES));
    return this.files.attach(principal, access, at, bytes);
  }

  /** A POST, because each link is a recorded access of its own. */
  @Post(":proposalId/file/link")
  @HttpCode(201)
  @RequirePermission(`${VENDOR_PROPOSALS}.read`, HERE)
  @SelfAudited()
  link(
    @ZodParams(proposalParam) at: ProposalParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DocumentLinkView> {
    return this.files.link(principal, access, at);
  }
}
