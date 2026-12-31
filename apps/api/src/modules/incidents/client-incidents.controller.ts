import { Controller, Get, UseGuards } from "@nestjs/common";
import { uuid, type ClientIncidentList } from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS } from "../../common/rate-limit/route-limits.js";
import { ZodParams } from "../../common/zod.js";
import { CallerChecked, CurrentPrincipal, FAMILY } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { IncidentBoard } from "./incident-board.service.js";

const projectParam = z.object({ projectId: uuid });

/**
 * What the family is told of what went wrong (AC-14.4), one by one and only once somebody shows it to them. Not
 * permission-keyed, like the rest of the portal: the service answers for the caller's own wedding and 404s everyone else.
 */
@Controller("projects/weddings/:projectId/incidents")
@UseGuards(WeddingDayGuard)
@RateLimit(CLIENT_READS)
@CallerChecked(
  "requireOwn finds the wedding among the caller's own, before anything of it is read",
  FAMILY,
)
export class ClientIncidentsController {
  constructor(private readonly board: IncidentBoard) {}

  @Get()
  list(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientIncidentList> {
    return this.board.forFamily(principal, projectId);
  }
}
