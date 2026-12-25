import { Controller, Get, UseGuards } from "@nestjs/common";
import {
  homesToCallQuery,
  uuid,
  type GuestCallFigures,
  type HomesToCallPage,
  type HomesToCallQuery,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../../common/request-context.js";
import { ZodParams, ZodQuery } from "../../../common/zod.js";
import { CurrentAccess, CurrentPrincipal, RequirePermission } from "../../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../../policy/guests-feature.guard.js";
import type { Principal } from "../../../policy/principal.types.js";
import { REPLIES } from "../guest-reach.js";
import { HomesToCall } from "./homes-to-call.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;

const PROJECT = { projectParam: "projectId" } as const;

/**
 * Whom to call (TW-53, D-375), behind the `guests` switch, for whoever reads what households told AMPM: the RSVP team, the
 * Project Manager and the Super Admin (permission-matrix §5.10).
 */
@Controller("projects-admin/weddings/:projectId/guest-calls")
@UseGuards(GuestsFeatureGuard)
export class HomesToCallController {
  constructor(private readonly homes: HomesToCall) {}

  @Get()
  @RequirePermission(`${REPLIES}.read`, PROJECT)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodQuery(homesToCallQuery) query: HomesToCallQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HomesToCallPage> {
    return this.homes.list(principal, access, projectId, query);
  }

  @Get("figures")
  @RequirePermission(`${REPLIES}.read`, PROJECT)
  figures(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestCallFigures> {
    return this.homes.figures(principal, access, projectId);
  }
}
