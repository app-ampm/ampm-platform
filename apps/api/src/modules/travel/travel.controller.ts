import { Controller, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  homesWithoutTravelQuery,
  journeyAddRequest,
  journeyUpdateRequest,
  uuid,
  type HomesWithoutTravelPage,
  type HomesWithoutTravelQuery,
  type HouseholdTravel,
  type JourneyAddRequest,
  type JourneysChanged,
  type JourneyUpdateRequest,
  type WeddingTravel,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../common/request-context.js";
import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import type { Principal } from "../../policy/principal.types.js";
import { Journeys, type JourneyAt } from "./journeys.service.js";
import { TRAVEL } from "./travel-keys.js";
import type { HomeAt } from "./travel.repository.js";
import { TravelService } from "./travel.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
const journeyParam = z.object({ projectId: uuid, journeyId: uuid });
const homeParam = z.object({ projectId: uuid, householdId: uuid });

const HERE = { projectParam: "projectId" } as const;

/**
 * Who comes and leaves when, and by what (TW-56, permission-matrix §5.11, D-386), behind the `guests` switch. Everybody
 * on a journey is a guest by name, never with a number or a need.
 */
@Controller("projects-admin/weddings/:projectId/travel")
@UseGuards(GuestsFeatureGuard)
export class TravelController {
  constructor(
    private readonly travel: TravelService,
    private readonly journeys: Journeys,
  ) {}

  @Get()
  @RequirePermission(`${TRAVEL}.read`, HERE)
  read(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingTravel> {
    return this.travel.read(principal, access, projectId);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${TRAVEL}.create`, HERE)
  @SelfAudited()
  async add(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(journeyAddRequest) body: JourneyAddRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<JourneysChanged> {
    return { journeys: await this.journeys.add(principal, access, projectId, body) };
  }

  @Get("waiting")
  @RequirePermission(`${TRAVEL}.read`, HERE)
  waiting(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodQuery(homesWithoutTravelQuery) query: HomesWithoutTravelQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HomesWithoutTravelPage> {
    return this.travel.waiting(principal, access, projectId, query);
  }

  @Get("homes/:householdId")
  @RequirePermission(`${TRAVEL}.read`, HERE)
  ofHome(
    @ZodParams(homeParam) at: HomeAt,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HouseholdTravel> {
    return this.travel.ofHome(principal, access, at);
  }

  @Patch(":journeyId")
  @RequirePermission(`${TRAVEL}.update`, HERE)
  @SelfAudited()
  async update(
    @ZodParams(journeyParam) at: JourneyAt,
    @ZodBody(journeyUpdateRequest) body: JourneyUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<JourneysChanged> {
    return { journeys: await this.journeys.update(principal, access, at, body) };
  }

  @Post(":journeyId/cancel")
  @HttpCode(200)
  @RequirePermission(`${TRAVEL}.update`, HERE)
  @SelfAudited()
  async cancel(
    @ZodParams(journeyParam) at: JourneyAt,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<JourneysChanged> {
    return { journeys: await this.journeys.cancel(principal, access, at) };
  }
}
