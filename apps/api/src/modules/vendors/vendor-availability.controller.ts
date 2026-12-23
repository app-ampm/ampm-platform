import { Controller, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  uuid,
  vendorAvailabilityCreateRequest,
  vendorAvailabilityUpdateRequest,
  type VendorAvailabilityCreateRequest,
  type VendorAvailabilityList,
  type VendorAvailabilityUpdateRequest,
  type VendorAvailabilityWindow,
} from "@ampm/core";
import { z } from "zod";

import { ZodBody, ZodParams } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { VENDOR_AVAILABILITY } from "./vendor-audience.js";
import { VendorAvailabilityReads } from "./vendor-availability-reads.service.js";
import { VendorAvailabilityService } from "./vendor-availability.service.js";

const vendorParam = z.object({ vendorId: uuid });
const windowParam = z.object({ vendorId: uuid, windowId: uuid });
type VendorParam = z.infer<typeof vendorParam>;
type WindowParam = z.infer<typeof windowParam>;

/**
 * When a vendor is free (GP-21, permission-matrix §5.8, D-328): the Vendor Coordinator and the Super Admin write it
 * down, the Project Managers read it, and nobody deletes any of it. Behind the `weddings` switch.
 */
@Controller("vendors-admin/vendors/:vendorId/availability")
@UseGuards(WeddingsFeatureGuard)
export class VendorAvailabilityController {
  constructor(
    private readonly reads: VendorAvailabilityReads,
    private readonly availability: VendorAvailabilityService,
  ) {}

  @Get()
  @RequirePermission(`${VENDOR_AVAILABILITY}.read`)
  list(@ZodParams(vendorParam) { vendorId }: VendorParam): Promise<VendorAvailabilityList> {
    return this.reads.list(vendorId);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${VENDOR_AVAILABILITY}.create`)
  @SelfAudited()
  create(
    @ZodParams(vendorParam) { vendorId }: VendorParam,
    @ZodBody(vendorAvailabilityCreateRequest) body: VendorAvailabilityCreateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorAvailabilityWindow> {
    return this.availability.create(principal, vendorId, body);
  }

  @Patch(":windowId")
  @RequirePermission(`${VENDOR_AVAILABILITY}.update`)
  @SelfAudited()
  update(
    @ZodParams(windowParam) at: WindowParam,
    @ZodBody(vendorAvailabilityUpdateRequest) body: VendorAvailabilityUpdateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorAvailabilityWindow> {
    return this.availability.update(principal, at, body);
  }

  /** Somebody asked the vendor again, and it is still so. */
  @Post(":windowId/confirm")
  @HttpCode(200)
  @RequirePermission(`${VENDOR_AVAILABILITY}.update`)
  @SelfAudited()
  confirm(
    @ZodParams(windowParam) at: WindowParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorAvailabilityWindow> {
    return this.availability.confirm(principal, at);
  }
}
