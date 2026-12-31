import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  errors,
  phoneChangesRequest,
  type KeptOwnWeddings,
  type KeptWeddings,
  type PhoneChangesAnswer,
  type PhoneChangesRequest,
} from "@ampm/core";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS } from "../../common/rate-limit/route-limits.js";
import type { Access } from "../../common/request-context.js";
import { ZodBody } from "../../common/zod.js";
import {
  CallerChecked,
  CurrentAccess,
  CurrentPrincipal,
  FAMILY,
  RequirePermission,
  SelfAudited,
  STAFF_ONLY,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { KeptWeddingsService } from "./kept-weddings.service.js";
import { PhoneChanges } from "./phone-changes.service.js";

/** What the phone app asks for itself, so that it works without a signal on a wedding's days (phase 4, D-412). */
@Controller("day-phone")
@UseGuards(WeddingDayGuard)
export class DayPhoneController {
  constructor(
    private readonly kept: KeptWeddingsService,
    private readonly changes: PhoneChanges,
  ) {}

  /** The weddings this person's phone keeps now; it lets go of every other one. */
  @Get("weddings")
  @RequirePermission("projects.wedding_projects.read", { acrossProjects: true })
  weddings(
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<KeptWeddings> {
    return this.kept.list(principal, access);
  }

  /** The same for a family's own phone (D-417): the service answers for their weddings, and 404s everyone else. */
  @Get("own-weddings")
  @RateLimit(CLIENT_READS)
  @CallerChecked("a client, about the weddings they belong to", FAMILY)
  ownWeddings(@CurrentPrincipal() principal: Principal): Promise<KeptOwnWeddings> {
    return this.kept.forFamily(principal);
  }

  /**
   * Takes what was done on the phone, in the order it was done (D-413). Each change asks for its own permission, and the
   * route for none: somebody who was taken off everything still hears what became of what they did.
   */
  @Post("changes")
  @HttpCode(200)
  @RateLimit({ name: "day_phone.changes", limit: 120, windowMs: 60_000, failClosed: false })
  @SelfAudited()
  @CallerChecked(
    "each change is checked by itself: the wedding must be one they reach, and its own service decides",
    STAFF_ONLY,
  )
  take(
    @ZodBody(phoneChangesRequest) body: PhoneChangesRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<PhoneChangesAnswer> {
    if (principal.type !== "staff") throw errors.notFound();
    return this.changes.take(principal, body);
  }
}
