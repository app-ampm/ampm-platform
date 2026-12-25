import { Controller, Get, UseGuards } from "@nestjs/common";
import { uuid, type GuestHeadcount, type HeadcountNeeds } from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../common/request-context.js";
import { ZodParams } from "../../common/zod.js";
import { CurrentAccess, CurrentPrincipal, RequirePermission } from "../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import type { Principal } from "../../policy/principal.types.js";
import { GuestHeadcounts } from "./guest-headcount.service.js";
import { ATTENDANCE, GUEST_NEEDS } from "./guest-reach.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;

const PROJECT = { projectParam: "projectId" } as const;

/** How many come to each function of one wedding (TW-52, D-359), behind the `guests` switch. */
@Controller("projects-admin/weddings/:projectId/guests/headcount")
@UseGuards(GuestsFeatureGuard)
export class GuestHeadcountController {
  constructor(private readonly headcounts: GuestHeadcounts) {}

  @Get()
  @RequirePermission(`${ATTENDANCE}.read`, PROJECT)
  get(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestHeadcount> {
    return this.headcounts.get(principal, access, projectId);
  }

  /** What those who come are allergic to, and what helps them get about: for the kitchen and the venue. */
  @Get("needs")
  @RequirePermission(`${GUEST_NEEDS}.read`, PROJECT)
  needs(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HeadcountNeeds> {
    return this.headcounts.needs(principal, access, projectId);
  }
}
