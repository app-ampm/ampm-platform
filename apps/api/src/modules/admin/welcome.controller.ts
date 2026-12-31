import { Controller, HttpCode, Post } from "@nestjs/common";
import type { WelcomePutAway } from "@ampm/core";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import {
  AuditExempt,
  CallerChecked,
  CurrentPrincipal,
  STAFF_ONLY,
} from "../../policy/decorators.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { WelcomeRepository } from "./welcome.repository.js";

/** The welcome a new colleague finds on their Home (D-476); whether it is still there is in `/me`. */
@Controller("me/welcome")
@CallerChecked("the team, about themselves: the caller's id is the only one it writes", STAFF_ONLY)
export class WelcomeController {
  constructor(private readonly welcomes: WelcomeRepository) {}

  /** They have read it. Pressed again, on another device, it changes nothing. */
  @Post()
  @HttpCode(200)
  @RateLimit({ name: "me.welcome", limit: 20, windowMs: 60_000, failClosed: false })
  @AuditExempt("a card put away on the person's own Home: nothing of the business changes")
  async putAway(@CurrentPrincipal() principal: Principal): Promise<WelcomePutAway> {
    await this.welcomes.putAway(staffId(principal), new Date());
    return { isPutAway: true };
  }
}
