import { Controller, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  uuid,
  vendorOptionCancelRequest,
  vendorOptionsCreateRequest,
  vendorOptionsSendRequest,
  vendorOptionUpdateRequest,
  type VendorContact,
  type VendorNotes,
  type VendorOptionCancelRequest,
  type VendorOptionItem,
  type VendorOptionList,
  type VendorOptionsCreateRequest,
  type VendorOptionsSendRequest,
  type VendorOptionUpdateRequest,
  type VendorReminderResult,
  type WeddingVendors,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../../common/request-context.js";
import { ZodBody, ZodParams } from "../../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../../policy/weddings-feature.guard.js";
import { VENDOR_ASSIGNMENTS, VENDOR_CONTACTS, VENDOR_NOTES } from "../vendor-audience.js";
import { VendorOptionsReads } from "./vendor-options-reads.service.js";
import { VendorOptionsService } from "./vendor-options.service.js";
import { VendorReminders } from "./vendor-reminders.service.js";

const projectParam = z.object({ projectId: uuid });
const optionParam = z.object({ projectId: uuid, optionId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
type OptionParam = z.infer<typeof optionParam>;

const HERE = { projectParam: "projectId" } as const;

/**
 * The vendors of a wedding (TW-38, permission-matrix §5.8, D-330): the Vendor Coordinator and the Super Admin work
 * with them on every wedding, a Project Manager on their own, and the creative lead, Hospitality and Finance read
 * them. Writing down a family's answer is `VendorAnswersController`. Behind the `weddings` switch.
 */
@Controller("projects-admin/weddings/:projectId/vendors")
@UseGuards(WeddingsFeatureGuard)
export class VendorOptionsController {
  constructor(
    private readonly options: VendorOptionsService,
    private readonly reads: VendorOptionsReads,
    private readonly reminders: VendorReminders,
  ) {}

  @Get()
  @RequirePermission(`${VENDOR_ASSIGNMENTS}.read`, HERE)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingVendors> {
    return this.reads.list(principal, access, projectId);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${VENDOR_ASSIGNMENTS}.create`, HERE)
  @SelfAudited()
  add(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(vendorOptionsCreateRequest) body: VendorOptionsCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorOptionList> {
    return this.options.add(principal, access, projectId, body);
  }

  /** Shows the named options to the family. */
  @Post("send")
  @HttpCode(200)
  @RequirePermission(`${VENDOR_ASSIGNMENTS}.update`, HERE)
  @SelfAudited()
  send(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(vendorOptionsSendRequest) body: VendorOptionsSendRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorOptionList> {
    return this.options.send(principal, access, projectId, body);
  }

  /** Reminds the family of the vendors it has still to choose from. */
  @Post("remind")
  @HttpCode(200)
  @RequirePermission(`${VENDOR_ASSIGNMENTS}.update`, HERE)
  @SelfAudited()
  remind(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorReminderResult> {
    return this.reminders.remind(principal, access, projectId);
  }

  @Patch(":optionId")
  @RequirePermission(`${VENDOR_ASSIGNMENTS}.update`, HERE)
  @SelfAudited()
  update(
    @ZodParams(optionParam) at: OptionParam,
    @ZodBody(vendorOptionUpdateRequest) body: VendorOptionUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorOptionItem> {
    return this.options.update(principal, access, at, body);
  }

  @Post(":optionId/cancel")
  @HttpCode(200)
  @RequirePermission(`${VENDOR_ASSIGNMENTS}.update`, HERE)
  @SelfAudited()
  cancel(
    @ZodParams(optionParam) at: OptionParam,
    @ZodBody(vendorOptionCancelRequest) body: VendorOptionCancelRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorOptionItem> {
    return this.options.cancel(principal, access, at, body);
  }

  /** Who to ring about this wedding (AC-08.5): the Project Manager's and Hospitality's way to a vendor's contact. */
  @Get(":optionId/contact")
  @RequirePermission(`${VENDOR_CONTACTS}.read`, HERE)
  contact(
    @ZodParams(optionParam) at: OptionParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorContact> {
    return this.reads.contact(principal, access, at);
  }

  @Get(":optionId/notes")
  @RequirePermission(`${VENDOR_NOTES}.read`, HERE)
  notes(
    @ZodParams(optionParam) at: OptionParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorNotes> {
    return this.reads.notes(principal, access, at);
  }
}
