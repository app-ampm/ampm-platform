import { Controller, Get, UseGuards } from "@nestjs/common";
import { uuid, type ClientFunctionDetail, type ClientFunctionList } from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS } from "../../common/rate-limit/route-limits.js";
import { ZodParams } from "../../common/zod.js";
import { CallerChecked, CurrentPrincipal, FAMILY } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { ClientFunctionsService } from "./client-functions.service.js";

const projectParam = z.object({ projectId: uuid });
const functionParam = z.object({ projectId: uuid, functionId: uuid });

/**
 * The family's functions (CP-22, CP-23), behind the same switch as the team's. Not permission-keyed, like the
 * rest of the portal: the service answers for the caller's own wedding and 404s everyone else.
 */
@Controller("projects/weddings/:projectId/functions")
@UseGuards(WeddingsFeatureGuard)
@RateLimit(CLIENT_READS)
@CallerChecked(
  "requireOwn finds the wedding among the caller's own, before anything of it is read",
  FAMILY,
)
export class ClientFunctionsController {
  constructor(private readonly functions: ClientFunctionsService) {}

  @Get()
  list(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientFunctionList> {
    return this.functions.list(principal, projectId);
  }

  @Get(":functionId")
  get(
    @ZodParams(functionParam) { projectId, functionId }: z.infer<typeof functionParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientFunctionDetail> {
    return this.functions.get(principal, projectId, functionId);
  }
}
