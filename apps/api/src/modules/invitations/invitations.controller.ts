import { Controller, Delete, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  invitationCreateRequest,
  invitationUpdateRequest,
  uuid,
  type InvitationCreateRequest,
  type InvitationDetail,
  type InvitationList,
  type InvitationUpdateRequest,
  type RecordRemoved,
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
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { INVITATIONS } from "./invitation-keys.js";
import { InvitationSharing } from "./invitation-sharing.service.js";
import { Invitations } from "./invitations.service.js";

const projectParam = z.object({ projectId: uuid });
const invitationParam = projectParam.extend({ invitationId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
type InvitationParam = z.infer<typeof invitationParam>;

const HERE = { projectParam: "projectId" } as const;

/**
 * What a wedding's guests will be sent (TW-41, permission-matrix §5.10 "Invitations and versions", D-338). The
 * creative lead, the wedding's Project Manager and the Super Admin begin one and show it; the RSVP team reads it and
 * puts its words right; the rest of the team has no part in it. Only the Super Admin deletes one. Behind the
 * `weddings` switch.
 */
@Controller("projects-admin/weddings/:projectId/invitations")
@UseGuards(WeddingsFeatureGuard)
export class InvitationsController {
  constructor(
    private readonly invitations: Invitations,
    private readonly sharing: InvitationSharing,
  ) {}

  @Get()
  @RequirePermission(`${INVITATIONS}.read`, HERE)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<InvitationList> {
    return this.invitations.list(principal, access, projectId);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${INVITATIONS}.create`, HERE)
  @SelfAudited()
  create(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(invitationCreateRequest) body: InvitationCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<InvitationDetail> {
    return this.invitations.create(principal, access, projectId, body);
  }

  @Get(":invitationId")
  @RequirePermission(`${INVITATIONS}.read`, HERE)
  one(
    @ZodParams(invitationParam) at: InvitationParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<InvitationDetail> {
    return this.invitations.one(principal, access, at);
  }

  @Patch(":invitationId")
  @RequirePermission(`${INVITATIONS}.update`, HERE)
  @SelfAudited()
  update(
    @ZodParams(invitationParam) at: InvitationParam,
    @ZodBody(invitationUpdateRequest) body: InvitationUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<InvitationDetail> {
    return this.invitations.update(principal, access, at, body);
  }

  @Delete(":invitationId")
  @RequirePermission(`${INVITATIONS}.delete`, HERE)
  @SelfAudited()
  remove(
    @ZodParams(invitationParam) at: InvitationParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<RecordRemoved> {
    return this.invitations.remove(principal, access, at);
  }

  /** Putting one away takes it from the family, so it is for those who show it to them (§7). */
  @Post(":invitationId/close")
  @HttpCode(200)
  @RequirePermission(`${INVITATIONS}.share`, HERE)
  @SelfAudited()
  close(
    @ZodParams(invitationParam) at: InvitationParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<InvitationDetail> {
    return this.sharing.close(principal, access, at);
  }

  @Post(":invitationId/reopen")
  @HttpCode(200)
  @RequirePermission(`${INVITATIONS}.share`, HERE)
  @SelfAudited()
  reopen(
    @ZodParams(invitationParam) at: InvitationParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<InvitationDetail> {
    return this.sharing.reopen(principal, access, at);
  }
}
