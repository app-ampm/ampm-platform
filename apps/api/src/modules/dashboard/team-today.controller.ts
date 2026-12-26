import { Controller, Get, UseGuards } from "@nestjs/common";
import type { TeamToday } from "@ampm/core";

import { CurrentPrincipal, RequirePermission } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { TeamTodayReads } from "./team-today.service.js";

/** What is on today at the weddings somebody opens (TW-01, D-421), behind the `wedding_day` switch. */
@Controller("projects-admin")
@UseGuards(WeddingDayGuard)
export class TeamTodayController {
  constructor(private readonly today: TeamTodayReads) {}

  @Get("today")
  @RequirePermission("projects.wedding_projects.read", { acrossProjects: true })
  read(@CurrentPrincipal() principal: Principal): Promise<TeamToday> {
    return this.today.of(principal);
  }
}
