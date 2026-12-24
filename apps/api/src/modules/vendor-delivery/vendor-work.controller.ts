import { Controller, Get, UseGuards } from "@nestjs/common";
import {
  uuid,
  vendorWeddingQuery,
  vendorWorkQuery,
  type VendorWeddingPage,
  type VendorWeddingQuery,
  type VendorWorkList,
  type VendorWorkQuery,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../common/request-context.js";
import { ZodParams, ZodQuery } from "../../common/zod.js";
import { CurrentAccess, CurrentPrincipal, RequirePermission } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { VENDOR_ASSIGNMENTS } from "../vendors/vendor-audience.js";
import { VendorWork } from "./vendor-work.service.js";

const vendorParam = z.object({ vendorId: uuid });

/**
 * What a vendor does for AMPM (TW-60, TW-61, D-335): its weddings on its own page, those of the reader or all of them;
 * and a line of it for each vendor of the list, for whoever reads every wedding's. Behind the `weddings` switch.
 */
@Controller("vendors-admin")
@UseGuards(WeddingsFeatureGuard)
export class VendorWorkController {
  constructor(private readonly work: VendorWork) {}

  @Get("work")
  @RequirePermission(`${VENDOR_ASSIGNMENTS}.read`)
  summaries(
    @ZodQuery(vendorWorkQuery) { ids }: VendorWorkQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorWorkList> {
    return this.work.summaries(principal, access, ids);
  }

  @Get("vendors/:vendorId/weddings")
  @RequirePermission(`${VENDOR_ASSIGNMENTS}.read`, { acrossProjects: true })
  weddings(
    @ZodParams(vendorParam) { vendorId }: z.infer<typeof vendorParam>,
    @ZodQuery(vendorWeddingQuery) query: VendorWeddingQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorWeddingPage> {
    return this.work.weddingsOf(principal, access, vendorId, query);
  }
}
