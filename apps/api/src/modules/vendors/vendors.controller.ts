import { Controller, Delete, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  uuid,
  vendorCountsQuery,
  vendorCreateRequest,
  vendorListQuery,
  vendorUpdateRequest,
  type VendorCounts,
  type VendorCountsQuery,
  type VendorCreateRequest,
  type VendorListQuery,
  type VendorPage,
  type VendorProfile,
  type VendorRemovedResponse,
  type VendorUpdateRequest,
} from "@ampm/core";
import { z } from "zod";

import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { VendorsService } from "./vendors.service.js";

const vendorParam = z.object({ vendorId: uuid });
type VendorParam = z.infer<typeof vendorParam>;

const KEY = "vendors.vendor_profiles_client_fields";

/**
 * AMPM's vendors (TW-60, TW-61, permission-matrix §5.8, D-328): the Vendor Coordinator and the Super Admin keep
 * them, and Sales, the Project Managers, the creative and hospitality leads and Finance read them. No client route
 * is here: what a wedding's family sees of a vendor comes with its own model. Behind the `weddings` switch.
 */
@Controller("vendors-admin/vendors")
@UseGuards(WeddingsFeatureGuard)
export class VendorsController {
  constructor(private readonly vendors: VendorsService) {}

  @Get()
  @RequirePermission(`${KEY}.read`)
  list(
    @ZodQuery(vendorListQuery) query: VendorListQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorPage> {
    return this.vendors.list(principal, query);
  }

  /** How many the same filters leave in each category, for the chips above the list. */
  @Get("counts")
  @RequirePermission(`${KEY}.read`)
  counts(
    @ZodQuery(vendorCountsQuery) query: VendorCountsQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorCounts> {
    return this.vendors.counts(principal, query);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${KEY}.create`)
  @SelfAudited()
  create(
    @ZodBody(vendorCreateRequest) body: VendorCreateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorProfile> {
    return this.vendors.create(principal, body);
  }

  @Get(":vendorId")
  @RequirePermission(`${KEY}.read`)
  get(@ZodParams(vendorParam) { vendorId }: VendorParam): Promise<VendorProfile> {
    return this.vendors.get(vendorId);
  }

  @Patch(":vendorId")
  @RequirePermission(`${KEY}.update`)
  @SelfAudited()
  update(
    @ZodParams(vendorParam) { vendorId }: VendorParam,
    @ZodBody(vendorUpdateRequest) body: VendorUpdateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorProfile> {
    return this.vendors.update(principal, vendorId, body);
  }

  @Delete(":vendorId")
  @RequirePermission(`${KEY}.delete`)
  @SelfAudited()
  remove(
    @ZodParams(vendorParam) { vendorId }: VendorParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorRemovedResponse> {
    return this.vendors.remove(principal, vendorId);
  }
}
