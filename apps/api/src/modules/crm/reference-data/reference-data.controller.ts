import { Controller, Get, HttpCode, Patch, Post } from "@nestjs/common";
import {
  leadSourceCreateRequest,
  leadSourceUpdateRequest,
  serviceTypeUpdateRequest,
  uuid,
  type LeadSourceCreateRequest,
  type LeadSourceUpdateRequest,
  type ReferenceDataView,
  type ReferenceLeadSource,
  type ReferenceServiceType,
  type ServiceTypeUpdateRequest,
} from "@ampm/core";
import { z } from "zod";

import { ZodBody, ZodParams } from "../../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../../policy/decorators.js";
import { type Principal, staffId } from "../../../policy/principal.types.js";
import { ReferenceDataService } from "./reference-data.service.js";

const idParam = z.object({ id: uuid });
type IdParam = z.infer<typeof idParam>;

/**
 * TW-93 reference data (D-237), under the configuration permission (permission-matrix §5.1): the
 * Super Admin reads and writes it, Finance reads it. Every write self-audits.
 */
@Controller("crm")
export class ReferenceDataController {
  constructor(private readonly referenceData: ReferenceDataService) {}

  @Get("reference-data")
  @RequirePermission("admin.configurations.read")
  view(): Promise<ReferenceDataView> {
    return this.referenceData.view();
  }

  @Post("lead-sources")
  @RequirePermission("admin.configurations.create")
  @HttpCode(201)
  @SelfAudited()
  createLeadSource(
    @ZodBody(leadSourceCreateRequest) body: LeadSourceCreateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ReferenceLeadSource> {
    return this.referenceData.createLeadSource(body, staffId(principal));
  }

  @Patch("lead-sources/:id")
  @RequirePermission("admin.configurations.update")
  @SelfAudited()
  updateLeadSource(
    @ZodParams(idParam) params: IdParam,
    @ZodBody(leadSourceUpdateRequest) body: LeadSourceUpdateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ReferenceLeadSource> {
    return this.referenceData.updateLeadSource(params.id, body, staffId(principal));
  }

  @Patch("service-types/:id")
  @RequirePermission("admin.configurations.update")
  @SelfAudited()
  updateServiceType(
    @ZodParams(idParam) params: IdParam,
    @ZodBody(serviceTypeUpdateRequest) body: ServiceTypeUpdateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ReferenceServiceType> {
    return this.referenceData.updateServiceType(params.id, body, staffId(principal));
  }
}
