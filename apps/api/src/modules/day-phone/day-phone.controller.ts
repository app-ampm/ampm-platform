import { Controller, Get, UseGuards } from "@nestjs/common";
import type { KeptWeddings } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { CurrentAccess, CurrentPrincipal, RequirePermission } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { KeptWeddingsService } from "./kept-weddings.service.js";

/** What the phone app asks for itself, so that it works without a signal on a wedding's days (phase 4, D-412). */
@Controller("day-phone")
@UseGuards(WeddingDayGuard)
export class DayPhoneController {
  constructor(private readonly kept: KeptWeddingsService) {}

  /** The weddings this person's phone keeps now; it lets go of every other one. */
  @Get("weddings")
  @RequirePermission("projects.wedding_projects.read", { acrossProjects: true })
  weddings(
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<KeptWeddings> {
    return this.kept.list(principal, access);
  }
}
