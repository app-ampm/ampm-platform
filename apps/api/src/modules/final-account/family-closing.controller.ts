import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import { uuid, type ClosingStatementStanding, type DocumentLinkView } from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS, CLIENT_WRITES } from "../../common/rate-limit/route-limits.js";
import { ZodParams } from "../../common/zod.js";
import { CallerChecked, CurrentPrincipal, FAMILY, SelfAudited } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { FamilyClosing } from "./family-closing.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;

/** A family's closing statement (D-426), behind the `wedding_day` switch. The service answers for their own wedding alone. */
@Controller("projects/weddings/:projectId/closing-statement")
@UseGuards(WeddingDayGuard)
@RateLimit(CLIENT_READS)
@CallerChecked(
  "requireOwn finds the wedding among the caller's own, before anything of it is read",
  FAMILY,
)
export class FamilyClosingController {
  constructor(private readonly closing: FamilyClosing) {}

  @Get()
  standing(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClosingStatementStanding> {
    return this.closing.standing(principal, projectId);
  }

  /** The PDF, made as things stand now. A POST, because each link is a recorded access of its own. */
  @Post("link")
  @HttpCode(201)
  @RateLimit(CLIENT_WRITES)
  @SelfAudited()
  link(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<DocumentLinkView> {
    return this.closing.link(principal, projectId);
  }
}
