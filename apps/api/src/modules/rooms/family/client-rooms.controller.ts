import { Controller, Get, UseGuards } from "@nestjs/common";
import { uuid, type ClientHouseholdRooms, type ClientRooms } from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS } from "../../../common/rate-limit/route-limits.js";
import { ZodParams } from "../../../common/zod.js";
import { CallerChecked, CurrentPrincipal, FAMILY } from "../../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../../policy/guests-feature.guard.js";
import type { Principal } from "../../../policy/principal.types.js";
import { ClientRoomsService } from "./client-rooms.service.js";

const projectParam = z.object({ projectId: uuid });
const householdParam = projectParam.extend({ householdId: uuid });

/**
 * Where a family's own guests sleep (CP-31, CP-32, D-385), behind the `guests` switch. Not permission-keyed, like the
 * rest of the portal: the service answers for the caller's own wedding and 404s everyone else. Read only.
 */
@Controller("projects/weddings/:projectId/rooms")
@UseGuards(GuestsFeatureGuard)
@RateLimit(CLIENT_READS)
@CallerChecked(
  "requireOwn finds the wedding among the caller's own, before anything of it is read",
  FAMILY,
)
export class ClientRoomsController {
  constructor(private readonly rooms: ClientRoomsService) {}

  @Get()
  numbers(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientRooms> {
    return this.rooms.numbers(principal, projectId);
  }

  @Get("households/:householdId")
  household(
    @ZodParams(householdParam) at: z.infer<typeof householdParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientHouseholdRooms> {
    return this.rooms.household(principal, at);
  }
}
