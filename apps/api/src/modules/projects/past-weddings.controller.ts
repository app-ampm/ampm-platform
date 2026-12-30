import { Controller, Get, UseGuards } from "@nestjs/common";
import type { PastWeddings } from "@ampm/core";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS } from "../../common/rate-limit/route-limits.js";
import { CallerChecked, CurrentPrincipal } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { WeddingArchives } from "./wedding-archives.service.js";

/**
 * A client's weddings that are not open to them any more (AC-15.7, D-429), by name and with the day that was the last, so
 * that their home says where a wedding went and how to ask for it. Authenticated but not permission-keyed, like the rest of
 * the portal: it answers for the caller's own.
 */
@Controller("projects/past-weddings")
@UseGuards(WeddingDayGuard)
@RateLimit(CLIENT_READS)
@CallerChecked("only closed weddings that the caller belonged to; anybody but a client has none")
export class PastWeddingsController {
  constructor(private readonly archives: WeddingArchives) {}

  @Get()
  list(@CurrentPrincipal() principal: Principal): Promise<PastWeddings> {
    return this.archives.pastOf(principal);
  }
}
