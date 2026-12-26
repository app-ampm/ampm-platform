import { Controller, Get, Put, UseGuards } from "@nestjs/common";
import { departureRequest, uuid, type DepartureRequest, type WeddingDepartures } from "@ampm/core";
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
import { WeddingDayGuard } from "../../../policy/wedding-day.guard.js";
import { DEPARTURES } from "../travel-keys.js";
import { Departures } from "./departures.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;

const HERE = { projectParam: "projectId" } as const;

/** The days the guests go home (TW-55, D-424), behind the `wedding_day` and the `guests` switches. */
@Controller("projects-admin/weddings/:projectId/departures")
@UseGuards(WeddingDayGuard, GuestsFeatureGuard)
export class DeparturesController {
  constructor(private readonly departures: Departures) {}

  @Get()
  @RequirePermission(`${DEPARTURES}.read`, HERE)
  read(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingDepartures> {
    return this.departures.read(principal, access, projectId);
  }

  @Put()
  @RequirePermission(`${DEPARTURES}.update`, HERE)
  @SelfAudited()
  say(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(departureRequest) body: DepartureRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingDepartures> {
    return this.departures.say(principal, access, projectId, body);
  }
}
