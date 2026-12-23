import { Controller, Put, UseGuards } from "@nestjs/common";
import {
  uuid,
  vendorContactSharingRequest,
  type VendorContactSharingRequest,
  type VendorOptionItem,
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
import { VENDOR_CONTACTS } from "../vendor-audience.js";
import { VendorContactSharing } from "./vendor-contact-sharing.service.js";

const optionParam = z.object({ projectId: uuid, optionId: uuid });

/** Whether a wedding's family sees whom to ring at a vendor it chose (Q4, D-335): for those who keep the contacts. */
@Controller("projects-admin/weddings/:projectId/vendors/:optionId/contact-sharing")
@UseGuards(WeddingsFeatureGuard)
export class VendorContactSharingController {
  constructor(private readonly sharing: VendorContactSharing) {}

  @Put()
  @RequirePermission(`${VENDOR_CONTACTS}.update`, { projectParam: "projectId" })
  @SelfAudited()
  set(
    @ZodParams(optionParam) at: z.infer<typeof optionParam>,
    @ZodBody(vendorContactSharingRequest) body: VendorContactSharingRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorOptionItem> {
    return this.sharing.set(principal, access, at, body);
  }
}
