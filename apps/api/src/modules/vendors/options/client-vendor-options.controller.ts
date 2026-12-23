import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  uuid,
  vendorDecisionRequest,
  type ClientVendorOption,
  type ClientVendorOptionList,
  type VendorDecisionRequest,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS, CLIENT_WRITES } from "../../../common/rate-limit/route-limits.js";
import { ZodBody, ZodParams } from "../../../common/zod.js";
import { CurrentPrincipal, SelfAudited } from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../../policy/weddings-feature.guard.js";
import { ClientVendorOptionsService } from "./client-vendor-options.service.js";

const projectParam = z.object({ projectId: uuid });
const optionParam = z.object({ projectId: uuid, optionId: uuid });

/**
 * The family's vendors (CP-26), behind the `weddings` switch. Not permission-keyed, like the rest of the portal: the
 * service answers for the caller's own wedding and 404s everyone else.
 */
@Controller("projects/weddings/:projectId/vendors")
@UseGuards(WeddingsFeatureGuard)
@RateLimit(CLIENT_READS)
export class ClientVendorOptionsController {
  constructor(private readonly options: ClientVendorOptionsService) {}

  @Get()
  list(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientVendorOptionList> {
    return this.options.list(principal, projectId);
  }

  @Post(":optionId/decision")
  @HttpCode(200)
  @RateLimit(CLIENT_WRITES)
  @SelfAudited()
  decide(
    @ZodParams(optionParam) at: z.infer<typeof optionParam>,
    @ZodBody(vendorDecisionRequest) body: VendorDecisionRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientVendorOption> {
    return this.options.decide(principal, at, body);
  }
}
