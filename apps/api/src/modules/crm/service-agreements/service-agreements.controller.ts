import { Controller, Get, HttpCode, Patch, Post, Req } from "@nestjs/common";
import {
  MAX_DOCUMENT_UPLOAD_BYTES,
  serviceAgreementCreateRequest,
  serviceAgreementListQuery,
  serviceAgreementTransitionRequest,
  serviceAgreementUpdateRequest,
  uuid,
  type DocumentLinkView,
  type ServiceAgreementCreateRequest,
  type ServiceAgreementListQuery,
  type ServiceAgreementStaffPage,
  type ServiceAgreementStaffView,
  type ServiceAgreementTransitionRequest,
  type ServiceAgreementUpdateRequest,
} from "@ampm/core";
import type { Request } from "express";
import { z } from "zod";

import { octetStreamBody, readBoundedBody } from "../../../common/bounded-body.js";
import type { Access } from "../../../common/request-context.js";
import { UploadRoute } from "../../../common/upload-slot/upload-route.decorator.js";
import { ZodBody, ZodParams, ZodQuery } from "../../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { HOTEL_SERVICES } from "./agreement-reach.js";
import { AgreementSignedCopyService } from "./agreement-signed-copy.service.js";
import { ServiceAgreementsService } from "./service-agreements.service.js";

const agreementParam = z.object({ agreementId: uuid });

/**
 * The staff workspace for paid-service agreements (feature 10.2), keyed on `crm.service_agreements.*`
 * and scoped through `@CurrentAccess` (SA full, SM create/read/update, FA read; HT create/read/update on
 * hotel services, any other agreement being absent to it). PM's assigned scope is not yet route-reachable
 * (no projects until module E). Writes self-audit inside their service transaction.
 * Staff never accept through the status route: the client accepts in the portal, and an agreement signed
 * outside the app is recorded by attaching its signed copy (`POST …/signed-copy`).
 */
@Controller("crm")
export class ServiceAgreementsController {
  constructor(
    private readonly agreements: ServiceAgreementsService,
    private readonly signedCopies: AgreementSignedCopyService,
  ) {}

  @Get("service-agreements")
  @RequirePermission("crm.service_agreements.read", HOTEL_SERVICES)
  list(
    @ZodQuery(serviceAgreementListQuery) query: ServiceAgreementListQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ServiceAgreementStaffPage> {
    return this.agreements.list(principal, access, query);
  }

  @Get("service-agreements/:agreementId")
  @RequirePermission("crm.service_agreements.read", HOTEL_SERVICES)
  get(
    @ZodParams(agreementParam) params: { agreementId: string },
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ServiceAgreementStaffView> {
    return this.agreements.get(principal, access, params.agreementId);
  }

  @Post("service-agreements")
  @HttpCode(201)
  @RequirePermission("crm.service_agreements.create", HOTEL_SERVICES)
  @SelfAudited()
  create(
    @ZodBody(serviceAgreementCreateRequest) body: ServiceAgreementCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ServiceAgreementStaffView> {
    return this.agreements.create(principal, access, body);
  }

  @Patch("service-agreements/:agreementId")
  @RequirePermission("crm.service_agreements.update", HOTEL_SERVICES)
  @SelfAudited()
  update(
    @ZodParams(agreementParam) params: { agreementId: string },
    @ZodBody(serviceAgreementUpdateRequest) body: ServiceAgreementUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ServiceAgreementStaffView> {
    return this.agreements.updateTerms(principal, access, params.agreementId, body);
  }

  @Patch("service-agreements/:agreementId/status")
  @RequirePermission("crm.service_agreements.update", HOTEL_SERVICES)
  @SelfAudited()
  transition(
    @ZodParams(agreementParam) params: { agreementId: string },
    @ZodBody(serviceAgreementTransitionRequest) body: ServiceAgreementTransitionRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ServiceAgreementStaffView> {
    return this.agreements.transition(principal, access, params.agreementId, body);
  }

  // The raw file bytes are the request body (application/octet-stream), read here, after the guards
  // and in an upload slot (D-187); content, not extension, decides type.
  @Post("service-agreements/:agreementId/signed-copy")
  @HttpCode(200)
  @RequirePermission("crm.service_agreements.update", HOTEL_SERVICES)
  @UploadRoute()
  @SelfAudited()
  async markSignedOffline(
    @ZodParams(agreementParam) params: { agreementId: string },
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ServiceAgreementStaffView> {
    const bytes = await readBoundedBody(req, octetStreamBody(MAX_DOCUMENT_UPLOAD_BYTES));
    return this.signedCopies.markSignedOffline(principal, access, params.agreementId, bytes);
  }

  @Post("service-agreements/:agreementId/signed-copy/link")
  @HttpCode(201)
  @RequirePermission("crm.service_agreements.read", HOTEL_SERVICES)
  @SelfAudited()
  signedCopyLink(
    @ZodParams(agreementParam) params: { agreementId: string },
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DocumentLinkView> {
    return this.signedCopies.link(principal, access, params.agreementId);
  }
}
