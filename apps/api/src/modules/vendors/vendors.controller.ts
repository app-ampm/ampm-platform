import { Controller, Delete, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  uuid,
  vendorCountsQuery,
  vendorCreateRequest,
  vendorListQuery,
  vendorStatusChangeRequest,
  vendorUpdateRequest,
  type VendorCounts,
  type VendorCountsQuery,
  type VendorCreateRequest,
  type VendorListQuery,
  type VendorPage,
  type VendorProfile,
  type VendorRemovedResponse,
  type VendorStatusChangeRequest,
  type VendorStatusChangeResponse,
  type VendorUpdateRequest,
} from "@ampm/core";
import { z } from "zod";

import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { VENDOR_PROFILES } from "./vendor-audience.js";
import { VendorStatusChanges } from "./vendor-status.service.js";
import { VendorsService } from "./vendors.service.js";

const vendorParam = z.object({ vendorId: uuid });
type VendorParam = z.infer<typeof vendorParam>;

/**
 * AMPM's vendors (TW-60, TW-61, permission-matrix §5.8, D-328): the Vendor Coordinator and the Super Admin keep
 * them, and Sales, the Project Managers, the creative and hospitality leads and Finance read them. No client route
 * is here: what a wedding's family sees of a vendor comes with its own model. Behind the `weddings` switch.
 */
@Controller("vendors-admin/vendors")
@UseGuards(WeddingsFeatureGuard)
export class VendorsController {
  constructor(
    private readonly vendors: VendorsService,
    private readonly statuses: VendorStatusChanges,
  ) {}

  @Get()
  @RequirePermission(`${VENDOR_PROFILES}.read`)
  list(
    @ZodQuery(vendorListQuery) query: VendorListQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorPage> {
    return this.vendors.list(principal, query);
  }

  /** How many the same filters leave in each category, for the chips above the list. */
  @Get("counts")
  @RequirePermission(`${VENDOR_PROFILES}.read`)
  counts(
    @ZodQuery(vendorCountsQuery) query: VendorCountsQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorCounts> {
    return this.vendors.counts(principal, query);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${VENDOR_PROFILES}.create`)
  @SelfAudited()
  create(
    @ZodBody(vendorCreateRequest) body: VendorCreateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorProfile> {
    return this.vendors.create(principal, body);
  }

  /** One status for up to 200 vendors at once (AC-23.3). */
  @Post("status")
  @HttpCode(200)
  @RequirePermission(`${VENDOR_PROFILES}.update`)
  @SelfAudited()
  changeStatus(
    @ZodBody(vendorStatusChangeRequest) body: VendorStatusChangeRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorStatusChangeResponse> {
    return this.statuses.change(principal, body);
  }

  @Get(":vendorId")
  @RequirePermission(`${VENDOR_PROFILES}.read`)
  get(@ZodParams(vendorParam) { vendorId }: VendorParam): Promise<VendorProfile> {
    return this.vendors.get(vendorId);
  }

  @Patch(":vendorId")
  @RequirePermission(`${VENDOR_PROFILES}.update`)
  @SelfAudited()
  update(
    @ZodParams(vendorParam) { vendorId }: VendorParam,
    @ZodBody(vendorUpdateRequest) body: VendorUpdateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorProfile> {
    return this.vendors.update(principal, vendorId, body);
  }

  @Delete(":vendorId")
  @RequirePermission(`${VENDOR_PROFILES}.delete`)
  @SelfAudited()
  remove(
    @ZodParams(vendorParam) { vendorId }: VendorParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorRemovedResponse> {
    return this.vendors.remove(principal, vendorId);
  }
}
