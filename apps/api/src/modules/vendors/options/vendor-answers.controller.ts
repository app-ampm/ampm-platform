import { Controller, HttpCode, Post, Req, UseGuards } from "@nestjs/common";
import {
  MAX_DOCUMENT_UPLOAD_BYTES,
  uuid,
  vendorDecisionOnBehalfRequest,
  type DocumentLinkView,
  type VendorDecisionEvidence,
  type VendorDecisionOnBehalfRequest,
  type VendorOptionItem,
} from "@ampm/core";
import type { Request } from "express";
import { z } from "zod";

import { octetStreamBody, readBoundedBody } from "../../../common/bounded-body.js";
import type { Access } from "../../../common/request-context.js";
import { UploadRoute } from "../../../common/upload-slot/upload-route.decorator.js";
import { ZodBody, ZodParams } from "../../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../../policy/weddings-feature.guard.js";
import { VENDOR_ASSIGNMENTS } from "../vendor-audience.js";
import { VendorAnswersOnBehalf } from "./vendor-answers-on-behalf.service.js";

const optionParam = z.object({ projectId: uuid, optionId: uuid });
const evidenceParam = optionParam.extend({ documentId: uuid });
type OptionParam = z.infer<typeof optionParam>;

const HERE = { projectParam: "projectId" } as const;

/**
 * Writing down what a family said of a vendor on a call or in a message (AC-08.4, P-9, D-330). Who may write down
 * which answer is permission-matrix §7's, which the service asks: a yes is not the Vendor Coordinator's to write.
 */
@Controller("projects-admin/weddings/:projectId/vendors/:optionId")
@UseGuards(WeddingsFeatureGuard)
export class VendorAnswersController {
  constructor(private readonly answers: VendorAnswersOnBehalf) {}

  @Post("decision")
  @HttpCode(200)
  @RequirePermission(`${VENDOR_ASSIGNMENTS}.update`, HERE)
  @SelfAudited()
  record(
    @ZodParams(optionParam) at: OptionParam,
    @ZodBody(vendorDecisionOnBehalfRequest) body: VendorDecisionOnBehalfRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorOptionItem> {
    return this.answers.record(principal, access, at, body);
  }

  // The file is the raw body, read here, after the guards and in an upload slot (D-187).
  @Post("evidence")
  @HttpCode(201)
  @RequirePermission(`${VENDOR_ASSIGNMENTS}.update`, HERE)
  @UploadRoute()
  @SelfAudited()
  async addEvidence(
    @ZodParams(optionParam) at: OptionParam,
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorDecisionEvidence> {
    const bytes = await readBoundedBody(req, octetStreamBody(MAX_DOCUMENT_UPLOAD_BYTES));
    return this.answers.addEvidence(principal, access, at, bytes);
  }

  /** A POST, because each link is a recorded access of its own. */
  @Post("evidence/:documentId/link")
  @HttpCode(201)
  @RequirePermission(`${VENDOR_ASSIGNMENTS}.read`, HERE)
  @SelfAudited()
  evidenceLink(
    @ZodParams(evidenceParam) { documentId, ...at }: z.infer<typeof evidenceParam>,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DocumentLinkView> {
    return this.answers.evidenceLink(principal, access, at, documentId);
  }
}
