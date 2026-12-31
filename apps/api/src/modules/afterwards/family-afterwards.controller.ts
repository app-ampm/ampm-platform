import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import { feedbackRequest, uuid, type FamilyAfterwards, type FeedbackRequest } from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS, CLIENT_WRITES } from "../../common/rate-limit/route-limits.js";
import { ZodBody, ZodParams } from "../../common/zod.js";
import { CallerChecked, CurrentPrincipal, FAMILY, SelfAudited } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { FamilyAfterwardsService } from "./family-afterwards.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;

/** A family's wedding once it is over (CP-40, CP-41, D-428), behind the `wedding_day` switch. For their own wedding alone. */
@Controller("projects/weddings/:projectId")
@UseGuards(WeddingDayGuard)
@RateLimit(CLIENT_READS)
@CallerChecked(
  "requireOwn finds the wedding among the caller's own, before anything of it is read",
  FAMILY,
)
export class FamilyAfterwardsController {
  constructor(private readonly afterwards: FamilyAfterwardsService) {}

  @Get("afterwards")
  read(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<FamilyAfterwards> {
    return this.afterwards.read(principal, projectId);
  }

  @Post("feedback")
  @HttpCode(201)
  @RateLimit(CLIENT_WRITES)
  @SelfAudited()
  tell(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(feedbackRequest) body: FeedbackRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<FamilyAfterwards> {
    return this.afterwards.tell(principal, projectId, body);
  }
}
