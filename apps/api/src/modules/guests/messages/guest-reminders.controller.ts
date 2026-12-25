import { Controller, Get, Put, UseGuards } from "@nestjs/common";
import {
  guestRemindersRequest,
  uuid,
  type GuestReminders,
  type GuestRemindersRequest,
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
import { MESSAGES } from "../guest-reach.js";
import { GuestRemindersService } from "./guest-reminders.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;

const PROJECT = { projectParam: "projectId" } as const;

/**
 * The reminders a wedding sends by itself (TW-41, D-375), behind the `guests` switch. Whoever sends invitations to the
 * guests switches them on: the RSVP team and the Super Admin.
 */
@Controller("projects-admin/weddings/:projectId/guest-reminders")
@UseGuards(GuestsFeatureGuard)
export class GuestRemindersController {
  constructor(private readonly reminders: GuestRemindersService) {}

  @Get()
  @RequirePermission(`${MESSAGES}.read`, PROJECT)
  get(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestReminders> {
    return this.reminders.get(principal, access, projectId);
  }

  @Put()
  @RequirePermission(`${MESSAGES}.create`, PROJECT)
  @SelfAudited()
  write(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(guestRemindersRequest) body: GuestRemindersRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestReminders> {
    return this.reminders.write(principal, access, projectId, body);
  }
}
