import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import { uuid, type ApprovalReminderResult, type WeddingApprovalStanding } from "@ampm/core";
import { z } from "zod";

import { ZodParams } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { WeddingApprovals } from "./wedding-approvals.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;

const PROJECT = { projectParam: "projectId" } as const;

/**
 * One wedding's approvals taken together (TW-43, D-318), behind the `weddings` switch: how they stand, and
 * the reminder the team sends its family. Each approval by itself is `ApprovalsController`'s.
 */
@Controller("approvals-admin/weddings/:projectId")
@UseGuards(WeddingsFeatureGuard)
export class WeddingApprovalsController {
  constructor(private readonly approvals: WeddingApprovals) {}

  @Get()
  @RequirePermission("creative.approvals.read", PROJECT)
  standing(@ZodParams(projectParam) { projectId }: ProjectParam): Promise<WeddingApprovalStanding> {
    return this.approvals.standing(projectId);
  }

  @Post("reminder")
  @HttpCode(200)
  @RequirePermission("creative.approvals.update", PROJECT)
  @SelfAudited()
  remind(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ApprovalReminderResult> {
    return this.approvals.remind(principal, projectId);
  }
}
