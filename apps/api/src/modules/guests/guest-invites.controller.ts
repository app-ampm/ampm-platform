import { Controller, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  guestInvitesRequest,
  uuid,
  type GuestInvitesRequest,
  type GuestInvitesResponse,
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
import { GuestInvites } from "./guest-invites.service.js";
import { ATTENDANCE } from "./guest-reach.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;

/** Asks guests of one wedding to its functions, or takes them off (TW-50, AC-23.3, D-356), behind the `guests` switch. */
@Controller("projects-admin/weddings/:projectId/guests/functions")
@UseGuards(GuestsFeatureGuard)
export class GuestInvitesController {
  constructor(private readonly invites: GuestInvites) {}

  @Post()
  @HttpCode(200)
  @RequirePermission(`${ATTENDANCE}.update`, { projectParam: "projectId" })
  @SelfAudited()
  change(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(guestInvitesRequest) body: GuestInvitesRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestInvitesResponse> {
    return this.invites.change(principal, access, projectId, body);
  }
}
