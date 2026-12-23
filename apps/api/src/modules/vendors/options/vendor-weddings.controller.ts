import { Controller, Get, UseGuards } from "@nestjs/common";
import {
  uuid,
  vendorWeddingQuery,
  type VendorWeddingPage,
  type VendorWeddingQuery,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../../common/request-context.js";
import { ZodParams, ZodQuery } from "../../../common/zod.js";
import { CurrentAccess, CurrentPrincipal, RequirePermission } from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../../policy/weddings-feature.guard.js";
import { VENDOR_ASSIGNMENTS } from "../vendor-audience.js";
import { VendorOptionsReads } from "./vendor-options-reads.service.js";

const vendorParam = z.object({ vendorId: uuid });

/** The weddings a vendor was offered for, on its own page (TW-61): the reader's own weddings, or all of them. */
@Controller("vendors-admin/vendors/:vendorId/weddings")
@UseGuards(WeddingsFeatureGuard)
export class VendorWeddingsController {
  constructor(private readonly reads: VendorOptionsReads) {}

  @Get()
  @RequirePermission(`${VENDOR_ASSIGNMENTS}.read`, { acrossProjects: true })
  list(
    @ZodParams(vendorParam) { vendorId }: z.infer<typeof vendorParam>,
    @ZodQuery(vendorWeddingQuery) query: VendorWeddingQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorWeddingPage> {
    return this.reads.weddingsOf(principal, access, vendorId, query);
  }
}
