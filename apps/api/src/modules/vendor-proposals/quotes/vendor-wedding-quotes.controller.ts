import { Controller, Get, UseGuards } from "@nestjs/common";
import {
  uuid,
  vendorWeddingQuoteQuery,
  type VendorWeddingQuotePage,
  type VendorWeddingQuoteQuery,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../../common/request-context.js";
import { ZodParams, ZodQuery } from "../../../common/zod.js";
import { CurrentAccess, CurrentPrincipal, RequirePermission } from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../../policy/weddings-feature.guard.js";
import { VENDOR_QUOTES } from "../vendor-proposal-keys.js";
import { VendorQuotes } from "./vendor-quotes.service.js";

const vendorParam = z.object({ vendorId: uuid });

/** What a vendor asked across AMPM's weddings, on its own page (TW-61): the reader's own weddings, or all of them. */
@Controller("vendors-admin/vendors/:vendorId/quotes")
@UseGuards(WeddingsFeatureGuard)
export class VendorWeddingQuotesController {
  constructor(private readonly quotes: VendorQuotes) {}

  @Get()
  @RequirePermission(`${VENDOR_QUOTES}.read`, { acrossProjects: true })
  list(
    @ZodParams(vendorParam) { vendorId }: z.infer<typeof vendorParam>,
    @ZodQuery(vendorWeddingQuoteQuery) query: VendorWeddingQuoteQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorWeddingQuotePage> {
    return this.quotes.ofVendor(principal, access, vendorId, query);
  }
}
