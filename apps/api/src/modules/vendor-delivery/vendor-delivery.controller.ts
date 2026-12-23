import { Controller, Delete, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  uuid,
  vendorDeliverableCreateRequest,
  vendorDeliverableMoveRequest,
  vendorDeliverableUpdateRequest,
  type VendorDeliverableCreateRequest,
  type VendorDeliverableMoveRequest,
  type VendorDeliverableUpdateRequest,
  type VendorDelivery,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../common/request-context.js";
import { ZodBody, ZodParams } from "../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { VENDOR_ASSIGNMENTS } from "../vendors/vendor-audience.js";
import { VendorDeliverables } from "./vendor-deliverables.service.js";
import { VendorFinishing } from "./vendor-finishing.service.js";

const optionParam = z.object({ projectId: uuid, optionId: uuid });
const deliverableParam = optionParam.extend({ deliverableId: uuid });
type OptionParam = z.infer<typeof optionParam>;
type DeliverableParam = z.infer<typeof deliverableParam>;

const DELIVERABLES = "vendors.vendor_deliverables";
const HERE = { projectParam: "projectId" } as const;
/** Hospitality passes too, for the one thing it does here: the service lets it mark what arrived, and no more. */
const MARKING = { ...HERE, fields: ["delivered"] } as const;

/**
 * What a vendor brings to a wedding, and when it is finished (TW-63, permission-matrix §5.8 and §7, D-335). The list
 * is read through the wedding's vendors, since Hospitality marks what arrived without a read of its own; the service
 * refuses who has no part in it. Behind the `weddings` switch.
 */
@Controller("projects-admin/weddings/:projectId/vendors/:optionId")
@UseGuards(WeddingsFeatureGuard)
export class VendorDeliveryController {
  constructor(
    private readonly deliverables: VendorDeliverables,
    private readonly finishing: VendorFinishing,
  ) {}

  @Get("deliverables")
  @RequirePermission(`${VENDOR_ASSIGNMENTS}.read`, HERE)
  list(
    @ZodParams(optionParam) at: OptionParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorDelivery> {
    return this.deliverables.list(principal, access, at);
  }

  @Post("deliverables")
  @HttpCode(201)
  @RequirePermission(`${DELIVERABLES}.create`, HERE)
  @SelfAudited()
  add(
    @ZodParams(optionParam) at: OptionParam,
    @ZodBody(vendorDeliverableCreateRequest) body: VendorDeliverableCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorDelivery> {
    return this.deliverables.add(principal, access, at, body);
  }

  @Patch("deliverables/:deliverableId")
  @RequirePermission(`${DELIVERABLES}.update`, HERE)
  @SelfAudited()
  update(
    @ZodParams(deliverableParam) at: DeliverableParam,
    @ZodBody(vendorDeliverableUpdateRequest) body: VendorDeliverableUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorDelivery> {
    return this.deliverables.update(principal, access, at, body);
  }

  @Post("deliverables/:deliverableId/moves")
  @HttpCode(200)
  @RequirePermission(`${DELIVERABLES}.update`, MARKING)
  @SelfAudited()
  move(
    @ZodParams(deliverableParam) at: DeliverableParam,
    @ZodBody(vendorDeliverableMoveRequest) body: VendorDeliverableMoveRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorDelivery> {
    return this.deliverables.move(principal, access, at, body);
  }

  @Delete("deliverables/:deliverableId")
  @RequirePermission(`${DELIVERABLES}.delete`, HERE)
  @SelfAudited()
  remove(
    @ZodParams(deliverableParam) at: DeliverableParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorDelivery> {
    return this.deliverables.remove(principal, access, at);
  }

  @Post("finish")
  @HttpCode(200)
  @RequirePermission(`${VENDOR_ASSIGNMENTS}.update`, HERE)
  @SelfAudited()
  finish(
    @ZodParams(optionParam) at: OptionParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorDelivery> {
    return this.finishing.finish(principal, access, at);
  }
}
