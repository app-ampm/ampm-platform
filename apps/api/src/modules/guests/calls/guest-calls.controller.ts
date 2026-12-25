import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  guestCallRequest,
  uuid,
  type GuestCall,
  type GuestCallRequest,
  type GuestCalls,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../../common/request-context.js";
import { ZodBody, ZodParams } from "../../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../../policy/guests-feature.guard.js";
import type { Principal } from "../../../policy/principal.types.js";
import { ATTENDANCE, REPLIES } from "../guest-reach.js";
import { GuestCallsService } from "./guest-calls.service.js";

const householdParam = z.object({ projectId: uuid, householdId: uuid });
type HouseholdParam = z.infer<typeof householdParam>;

const PROJECT = { projectParam: "projectId" } as const;

/**
 * The calls to one household (TW-53, D-375), behind the `guests` switch, with the rights of its replies: whoever may
 * change answers writes a call down, and whoever reads the replies as they were told reads the calls.
 */
@Controller("projects-admin/weddings/:projectId/households/:householdId/calls")
@UseGuards(GuestsFeatureGuard)
export class GuestCallsController {
  constructor(private readonly calls: GuestCallsService) {}

  @Get()
  @RequirePermission(`${REPLIES}.read`, PROJECT)
  list(
    @ZodParams(householdParam) ref: HouseholdParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestCalls> {
    return this.calls.list(principal, access, ref);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${ATTENDANCE}.update`, PROJECT)
  @SelfAudited()
  write(
    @ZodParams(householdParam) ref: HouseholdParam,
    @ZodBody(guestCallRequest) body: GuestCallRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestCall> {
    return this.calls.write(principal, access, ref, body);
  }
}
