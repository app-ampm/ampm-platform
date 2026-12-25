import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  guestHelpCloseRequest,
  guestHelpMatchRequest,
  guestHelpQuery,
  guestHelpSortRequest,
  uuid,
  type GuestHelpCloseRequest,
  type GuestHelpItem,
  type GuestHelpMatchRequest,
  type GuestHelpPage,
  type GuestHelpQuery,
  type GuestHelpSortRequest,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../../common/request-context.js";
import { ZodBody, ZodParams, ZodQuery } from "../../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../../policy/guests-feature.guard.js";
import type { Principal } from "../../../policy/principal.types.js";
import { HELP } from "../guest-reach.js";
import { GuestHelp } from "./guest-help.service.js";

const projectParam = z.object({ projectId: uuid });
const helpParam = projectParam.extend({ helpId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
type HelpParam = z.infer<typeof helpParam>;

const PROJECT = { projectParam: "projectId" } as const;

/** The guests who need the RSVP team (TW-57, permission-matrix §5.10, D-364), behind the `guests` switch. */
@Controller("projects-admin/weddings/:projectId/guest-help")
@UseGuards(GuestsFeatureGuard)
export class GuestHelpController {
  constructor(private readonly help: GuestHelp) {}

  @Get()
  @RequirePermission(`${HELP}.read`, PROJECT)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodQuery(guestHelpQuery) query: GuestHelpQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestHelpPage> {
    return this.help.list(principal, access, projectId, query);
  }

  @Post(":helpId/match")
  @HttpCode(200)
  @RequirePermission(`${HELP}.update`, PROJECT)
  @SelfAudited()
  match(
    @ZodParams(helpParam) ref: HelpParam,
    @ZodBody(guestHelpMatchRequest) body: GuestHelpMatchRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestHelpItem> {
    return this.help.match(principal, access, ref, body);
  }

  @Post(":helpId/sort")
  @HttpCode(200)
  @RequirePermission(`${HELP}.update`, PROJECT)
  @SelfAudited()
  sort(
    @ZodParams(helpParam) ref: HelpParam,
    @ZodBody(guestHelpSortRequest) body: GuestHelpSortRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestHelpItem> {
    return this.help.sort(principal, access, ref, body);
  }

  @Post(":helpId/close")
  @HttpCode(200)
  @RequirePermission(`${HELP}.update`, PROJECT)
  @SelfAudited()
  close(
    @ZodParams(helpParam) ref: HelpParam,
    @ZodBody(guestHelpCloseRequest) body: GuestHelpCloseRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestHelpItem> {
    return this.help.close(principal, access, ref, body);
  }
}
