import { Controller, Get, Put, UseGuards } from "@nestjs/common";
import {
  guestNeedsRequest,
  guestNotesRequest,
  uuid,
  type GuestNeedsRequest,
  type GuestNeedsWords,
  type GuestNotesRequest,
  type HouseholdNeeds,
  type HouseholdNotes,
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
import { GuestPrivate } from "./guest-private.service.js";
import { GUEST_NEEDS, GUEST_NOTES } from "./guest-reach.js";

const householdParam = z.object({ projectId: uuid, householdId: uuid });
const guestParam = z.object({ projectId: uuid, guestId: uuid });
type HouseholdParam = z.infer<typeof householdParam>;
type GuestParam = z.infer<typeof guestParam>;

const PROJECT = { projectParam: "projectId" } as const;

/**
 * The two parts of a guest few people read (AC-10.7, permission-matrix §4 and §5.10, D-354), each behind its own
 * right: what they are allergic to and need, which the RSVP team writes and Hospitality, the Project Manager and the
 * Super Admin read; and the team's own notes. Behind the `guests` switch.
 */
@Controller("projects-admin/weddings/:projectId")
@UseGuards(GuestsFeatureGuard)
export class GuestPrivateController {
  constructor(private readonly parts: GuestPrivate) {}

  @Get("households/:householdId/needs")
  @RequirePermission(`${GUEST_NEEDS}.read`, PROJECT)
  needs(
    @ZodParams(householdParam) ref: HouseholdParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HouseholdNeeds> {
    return this.parts.needs(principal, access, ref);
  }

  @Put("guests/:guestId/needs")
  @RequirePermission(`${GUEST_NEEDS}.update`, PROJECT)
  @SelfAudited()
  writeNeeds(
    @ZodParams(guestParam) ref: GuestParam,
    @ZodBody(guestNeedsRequest) body: GuestNeedsRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestNeedsWords> {
    return this.parts.writeNeeds(principal, access, ref, body);
  }

  @Get("households/:householdId/notes")
  @RequirePermission(`${GUEST_NOTES}.read`, PROJECT)
  notes(
    @ZodParams(householdParam) ref: HouseholdParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HouseholdNotes> {
    return this.parts.notes(principal, access, ref);
  }

  @Put("households/:householdId/notes")
  @RequirePermission(`${GUEST_NOTES}.update`, PROJECT)
  @SelfAudited()
  writeHouseholdNote(
    @ZodParams(householdParam) ref: HouseholdParam,
    @ZodBody(guestNotesRequest) body: GuestNotesRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestNotesRequest> {
    return this.parts.writeHouseholdNote(principal, access, ref, body);
  }

  @Put("guests/:guestId/notes")
  @RequirePermission(`${GUEST_NOTES}.update`, PROJECT)
  @SelfAudited()
  writeGuestNote(
    @ZodParams(guestParam) ref: GuestParam,
    @ZodBody(guestNotesRequest) body: GuestNotesRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestNotesRequest> {
    return this.parts.writeGuestNote(principal, access, ref, body);
  }
}
