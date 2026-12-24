import { Controller, Delete, Get, Post, UseGuards } from "@nestjs/common";
import {
  errors,
  teamCalendarQuery,
  type CalendarLink,
  type NewCalendarLink,
  type TeamCalendar,
  type TeamCalendarQuery,
} from "@ampm/core";

import { ZodQuery } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { CalendarLinks } from "./calendar-links.service.js";
import { TeamCalendarReads } from "./team-calendar.service.js";

const READ_WEDDINGS = "projects.wedding_projects.read";
const ACROSS = { acrossProjects: true } as const;

/** Whose link it is: always the caller's own, never one they name. */
function selfOf(principal: Principal): string {
  if (principal.type !== "staff") throw errors.notFound();
  return principal.userId;
}

/**
 * The team's calendar (TW-02, D-341), and the private link that puts it on a person's own phone, behind the
 * `weddings` switch. Whoever opens weddings may ask; what of each is on it to them, `TeamCalendarReads` says.
 */
@Controller("projects-admin/calendar")
@UseGuards(WeddingsFeatureGuard)
export class TeamCalendarController {
  constructor(
    private readonly calendar: TeamCalendarReads,
    private readonly links: CalendarLinks,
  ) {}

  @Get()
  @RequirePermission(READ_WEDDINGS, ACROSS)
  async between(
    @ZodQuery(teamCalendarQuery) query: TeamCalendarQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TeamCalendar> {
    return { entries: await this.calendar.between(principal, query) };
  }

  @Get("link")
  @RequirePermission(READ_WEDDINGS, ACROSS)
  link(@CurrentPrincipal() principal: Principal): Promise<CalendarLink> {
    return this.links.of(selfOf(principal));
  }

  @Post("link")
  @RequirePermission(READ_WEDDINGS, ACROSS)
  @SelfAudited()
  makeLink(@CurrentPrincipal() principal: Principal): Promise<NewCalendarLink> {
    return this.links.make(selfOf(principal));
  }

  @Delete("link")
  @RequirePermission(READ_WEDDINGS, ACROSS)
  @SelfAudited()
  endLink(@CurrentPrincipal() principal: Principal): Promise<CalendarLink> {
    return this.links.end(selfOf(principal));
  }
}
