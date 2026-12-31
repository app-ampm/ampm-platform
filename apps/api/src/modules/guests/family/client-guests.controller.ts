import { Controller, Get, UseGuards } from "@nestjs/common";
import {
  clientHouseholdQuery,
  uuid,
  type ClientGuests,
  type ClientHouseholdDetail,
  type ClientHouseholdPage,
  type ClientHouseholdQuery,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS } from "../../../common/rate-limit/route-limits.js";
import { ZodParams, ZodQuery } from "../../../common/zod.js";
import { CallerChecked, CurrentPrincipal, FAMILY } from "../../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../../policy/guests-feature.guard.js";
import type { Principal } from "../../../policy/principal.types.js";
import { ClientGuestsService } from "./client-guests.service.js";

const projectParam = z.object({ projectId: uuid });
const householdParam = projectParam.extend({ householdId: uuid });

/**
 * A family's own guests (CP-31 to CP-33, D-377), behind the `guests` switch. Not permission-keyed, like the rest of the
 * portal: the service answers for the caller's own wedding and 404s everyone else. Read only.
 */
@Controller("projects/weddings/:projectId/guests")
@UseGuards(GuestsFeatureGuard)
@RateLimit(CLIENT_READS)
@CallerChecked(
  "requireOwn finds the wedding among the caller's own, before anything of it is read",
  FAMILY,
)
export class ClientGuestsController {
  constructor(private readonly guests: ClientGuestsService) {}

  @Get()
  numbers(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientGuests> {
    return this.guests.numbers(principal, projectId);
  }

  @Get("households")
  households(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @ZodQuery(clientHouseholdQuery) query: ClientHouseholdQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientHouseholdPage> {
    return this.guests.households(principal, projectId, query);
  }

  @Get("households/:householdId")
  household(
    @ZodParams(householdParam) at: z.infer<typeof householdParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientHouseholdDetail> {
    return this.guests.household(principal, at);
  }
}
