import { Controller, Get } from "@nestjs/common";
import { errors, type StaffDashboard } from "@ampm/core";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CallerChecked, CurrentPrincipal } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { DashboardService } from "./dashboard.service.js";

/**
 * `GET /dashboard`: the staff dashboard's counts (TW-01, D-233). Staff only; which cards come back is the
 * service's decision, card by card, so the route itself needs no single permission.
 */
@Controller("dashboard")
@CallerChecked(
  "staff alone (anybody else hears so), and each card with the key of the list it sums up",
)
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  @RateLimit({ name: "dashboard.read", limit: 60, windowMs: 60_000, failClosed: false })
  read(@CurrentPrincipal() principal: Principal): Promise<StaffDashboard> {
    if (principal.type !== "staff") throw errors.forbidden("The dashboard is for AMPM staff");
    return this.dashboard.forStaff(principal);
  }
}
