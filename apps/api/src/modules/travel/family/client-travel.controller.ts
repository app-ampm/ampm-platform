import { Controller, Get, UseGuards } from "@nestjs/common";
import { uuid, type ClientHouseholdTravel, type ClientTravel } from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS } from "../../../common/rate-limit/route-limits.js";
import { ZodParams } from "../../../common/zod.js";
import { CallerChecked, CurrentPrincipal, FAMILY } from "../../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../../policy/guests-feature.guard.js";
import type { Principal } from "../../../policy/principal.types.js";
import { ClientTravelService } from "./client-travel.service.js";

const projectParam = z.object({ projectId: uuid });
const householdParam = projectParam.extend({ householdId: uuid });

/**
 * How a family's own guests come and go home (CP-31, CP-32, D-391), behind the `guests` switch. Not permission-keyed, like the
 * rest of the portal: the service answers for the caller's own wedding and 404s everyone else. Read only.
 */
@Controller("projects/weddings/:projectId/travel")
@UseGuards(GuestsFeatureGuard)
@RateLimit(CLIENT_READS)
@CallerChecked(
  "requireOwn finds the wedding among the caller's own, before anything of it is read",
  FAMILY,
)
export class ClientTravelController {
  constructor(private readonly travel: ClientTravelService) {}

  @Get()
  numbers(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientTravel> {
    return this.travel.numbers(principal, projectId);
  }

  @Get("households/:householdId")
  household(
    @ZodParams(householdParam) at: z.infer<typeof householdParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientHouseholdTravel> {
    return this.travel.household(principal, at);
  }
}
