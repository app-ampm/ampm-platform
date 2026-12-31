import { Controller, Get, UseGuards } from "@nestjs/common";
import { uuid, type ClientBudget, type ClientBudgetLine } from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS } from "../../common/rate-limit/route-limits.js";
import { ZodParams } from "../../common/zod.js";
import { CallerChecked, CurrentPrincipal, FAMILY } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { ClientBudgetService } from "./client-budget.service.js";

const projectParam = z.object({ projectId: uuid });
const lineParam = z.object({ projectId: uuid, lineId: uuid });

/**
 * The family's budget (CP-24), behind the same switch as the team's. Not permission-keyed, like the rest of
 * the portal: the service answers for the caller's own wedding and 404s everyone else.
 */
@Controller("projects/weddings/:projectId/budget")
@UseGuards(WeddingsFeatureGuard)
@RateLimit(CLIENT_READS)
@CallerChecked(
  "requireOwn finds the wedding among the caller's own, before anything of it is read",
  FAMILY,
)
export class ClientBudgetController {
  constructor(private readonly budget: ClientBudgetService) {}

  @Get()
  read(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientBudget> {
    return this.budget.read(principal, projectId);
  }

  @Get("lines/:lineId")
  line(
    @ZodParams(lineParam) { projectId, lineId }: z.infer<typeof lineParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientBudgetLine> {
    return this.budget.line(principal, projectId, lineId);
  }
}
