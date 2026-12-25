import { Controller, Get, Put, UseGuards } from "@nestjs/common";
import {
  guestSettingsRequest,
  uuid,
  type GuestSettings,
  type GuestSettingsRequest,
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
import { GUESTS } from "./guest-reach.js";
import { GuestSettingsService } from "./guest-settings.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;

const PROJECT = { projectParam: "projectId" } as const;

/**
 * How one wedding asks its guests (D-354), behind the `guests` switch. Everyone who reads its guests reads it. Whoever
 * may put guests on the list sets it: the RSVP team, the Project Manager and the Super Admin, and not Hospitality,
 * which only corrects a guest who is there.
 */
@Controller("projects-admin/weddings/:projectId/guest-settings")
@UseGuards(GuestsFeatureGuard)
export class GuestSettingsController {
  constructor(private readonly settings: GuestSettingsService) {}

  @Get()
  @RequirePermission(`${GUESTS}.read`, PROJECT)
  get(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestSettings> {
    return this.settings.get(principal, access, projectId);
  }

  @Put()
  @RequirePermission(`${GUESTS}.create`, PROJECT)
  @SelfAudited()
  write(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(guestSettingsRequest) body: GuestSettingsRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestSettings> {
    return this.settings.write(principal, access, projectId, body);
  }
}
