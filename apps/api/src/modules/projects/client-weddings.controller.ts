import { Controller, Get, UseGuards } from "@nestjs/common";
import { uuid, type ClientWeddingDetail, type ClientWeddingList } from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS } from "../../common/rate-limit/route-limits.js";
import { ZodParams } from "../../common/zod.js";
import { CallerChecked, CurrentPrincipal, FAMILY } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { ClientWeddingsService } from "./client-weddings.service.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";

const projectParam = z.object({ projectId: uuid });

/**
 * The family's own weddings (D-307), behind the same switch as the team's. Authenticated but not
 * permission-keyed, like the rest of the portal: the service answers for the caller's own weddings and 404s
 * everyone else.
 */
@Controller("projects/weddings")
@UseGuards(WeddingsFeatureGuard)
@RateLimit(CLIENT_READS)
@CallerChecked("only the weddings that the caller belongs to are read", FAMILY)
export class ClientWeddingsController {
  constructor(private readonly weddings: ClientWeddingsService) {}

  @Get()
  list(@CurrentPrincipal() principal: Principal): Promise<ClientWeddingList> {
    return this.weddings.list(principal);
  }

  @Get(":projectId")
  get(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientWeddingDetail> {
    return this.weddings.get(principal, projectId);
  }
}
