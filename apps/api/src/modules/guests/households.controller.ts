import { Controller, Delete, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  guestCreateRequest,
  guestUpdateRequest,
  householdCreateRequest,
  householdUpdateRequest,
  uuid,
  type GuestCreateRequest,
  type GuestUpdateRequest,
  type Household,
  type HouseholdCreateRequest,
  type HouseholdOptions,
  type HouseholdRemovedResponse,
  type HouseholdUpdateRequest,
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
import { HouseholdGuests } from "./household-guests.service.js";
import { Households } from "./households.service.js";

const projectParam = z.object({ projectId: uuid });
const householdParam = projectParam.extend({ householdId: uuid });
const guestParam = projectParam.extend({ guestId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
type HouseholdParam = z.infer<typeof householdParam>;
type GuestParam = z.infer<typeof guestParam>;

const PROJECT = { projectParam: "projectId" } as const;

/**
 * The households of one wedding and the people in them (TW-51, permission-matrix §5.10, D-354), behind the `guests`
 * switch. What a guest needs, and what the team notes, are never here: `GuestPrivateController` has them.
 */
@Controller("projects-admin/weddings/:projectId")
@UseGuards(GuestsFeatureGuard)
export class HouseholdsController {
  constructor(
    private readonly households: Households,
    private readonly guests: HouseholdGuests,
  ) {}

  /** What the household's form offers. Above `:householdId`, which would take its name. */
  @Get("households/options")
  @RequirePermission(`${GUESTS}.update`, PROJECT)
  options(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HouseholdOptions> {
    return this.households.options(principal, access, projectId);
  }

  @Get("households/:householdId")
  @RequirePermission(`${GUESTS}.read`, PROJECT)
  get(
    @ZodParams(householdParam) ref: HouseholdParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<Household> {
    return this.households.get(principal, access, ref);
  }

  @Post("households")
  @HttpCode(201)
  @RequirePermission(`${GUESTS}.create`, PROJECT)
  @SelfAudited()
  create(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(householdCreateRequest) body: HouseholdCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<Household> {
    return this.households.create(principal, access, projectId, body);
  }

  @Patch("households/:householdId")
  @RequirePermission(`${GUESTS}.update`, PROJECT)
  @SelfAudited()
  update(
    @ZodParams(householdParam) ref: HouseholdParam,
    @ZodBody(householdUpdateRequest) body: HouseholdUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<Household> {
    return this.households.update(principal, access, ref, body);
  }

  @Delete("households/:householdId")
  @RequirePermission(`${GUESTS}.delete`, PROJECT)
  @SelfAudited()
  remove(
    @ZodParams(householdParam) ref: HouseholdParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HouseholdRemovedResponse> {
    return this.households.remove(principal, access, ref);
  }

  @Post("households/:householdId/guests")
  @HttpCode(201)
  @RequirePermission(`${GUESTS}.create`, PROJECT)
  @SelfAudited()
  addGuest(
    @ZodParams(householdParam) ref: HouseholdParam,
    @ZodBody(guestCreateRequest) body: GuestCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<Household> {
    return this.guests.add(principal, access, ref, body);
  }

  @Patch("guests/:guestId")
  @RequirePermission(`${GUESTS}.update`, PROJECT)
  @SelfAudited()
  updateGuest(
    @ZodParams(guestParam) ref: GuestParam,
    @ZodBody(guestUpdateRequest) body: GuestUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<Household> {
    return this.guests.update(principal, access, ref, body);
  }

  @Delete("guests/:guestId")
  @RequirePermission(`${GUESTS}.delete`, PROJECT)
  @SelfAudited()
  removeGuest(
    @ZodParams(guestParam) ref: GuestParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<Household> {
    return this.guests.remove(principal, access, ref);
  }
}
