import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  householdReplyRequest,
  uuid,
  type Household,
  type HouseholdReplies,
  type HouseholdReplyRequest,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../common/request-context.js";
import { ZodBody, ZodParams } from "../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import type { Principal } from "../../policy/principal.types.js";
import { ATTENDANCE, REPLIES } from "./guest-reach.js";
import { HouseholdRepliesService } from "./household-replies.service.js";

const householdParam = z.object({ projectId: uuid, householdId: uuid });
type HouseholdParam = z.infer<typeof householdParam>;

const PROJECT = { projectParam: "projectId" } as const;

/**
 * What a household answered (TW-51, D-359), behind the `guests` switch. Whoever may change answers writes a reply down;
 * the replies as they were told are read by whom permission-matrix §5.10 names, a narrower circle than the answers'.
 */
@Controller("projects-admin/weddings/:projectId/households/:householdId/replies")
@UseGuards(GuestsFeatureGuard)
export class HouseholdRepliesController {
  constructor(private readonly replies: HouseholdRepliesService) {}

  @Get()
  @RequirePermission(`${REPLIES}.read`, PROJECT)
  list(
    @ZodParams(householdParam) ref: HouseholdParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HouseholdReplies> {
    return this.replies.list(principal, access, ref);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${ATTENDANCE}.update`, PROJECT)
  @SelfAudited()
  write(
    @ZodParams(householdParam) ref: HouseholdParam,
    @ZodBody(householdReplyRequest) body: HouseholdReplyRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<Household> {
    return this.replies.write(principal, access, ref, body);
  }
}
