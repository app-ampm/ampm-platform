import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  uuid,
  type DocumentLinkView,
  type FamilyMilestonePage,
  type FamilyPayments,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS } from "../../common/rate-limit/route-limits.js";
import { ZodParams } from "../../common/zod.js";
import { CurrentPrincipal, SelfAudited } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { FamilyPaymentsService } from "./family-payments.service.js";

const projectParam = z.object({ projectId: uuid });
const milestoneParam = z.object({ milestoneId: uuid });

type MilestoneParam = z.infer<typeof milestoneParam>;

/**
 * What a family pays for its wedding (CP-25, D-325), behind the same switch as the team's. Not permission-keyed,
 * like the rest of the portal: the service answers for the caller's own wedding and 404s everyone else.
 */
@Controller("projects")
@UseGuards(WeddingsFeatureGuard)
@RateLimit(CLIENT_READS)
export class FamilyPaymentsController {
  constructor(private readonly payments: FamilyPaymentsService) {}

  @Get("weddings/:projectId/payments")
  list(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<FamilyPayments> {
    return this.payments.list(principal, projectId);
  }

  @Get("payment-milestones/:milestoneId")
  one(
    @ZodParams(milestoneParam) { milestoneId }: MilestoneParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<FamilyMilestonePage> {
    return this.payments.one(principal, milestoneId);
  }

  /** A POST, because each link is a recorded access of its own. */
  @Post("payment-milestones/:milestoneId/invoice/link")
  @HttpCode(201)
  @SelfAudited()
  invoiceLink(
    @ZodParams(milestoneParam) { milestoneId }: MilestoneParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<DocumentLinkView> {
    return this.payments.invoiceLink(principal, milestoneId);
  }
}
