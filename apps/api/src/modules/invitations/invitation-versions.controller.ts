import { Controller, Delete, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  invitationVersionCreateRequest,
  invitationVersionUpdateRequest,
  uuid,
  versionShareRequest,
  type InvitationDetail,
  type InvitationVersionCreateRequest,
  type InvitationVersionUpdateRequest,
  type VersionShareRequest,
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
import { InvitationVersions } from "./invitation-versions.service.js";

const invitationParam = z.object({ projectId: uuid, invitationId: uuid });
const versionParam = invitationParam.extend({ versionId: uuid });
type InvitationParam = z.infer<typeof invitationParam>;
type VersionParam = z.infer<typeof versionParam>;

const HERE = { projectParam: "projectId" } as const;

/**
 * The versions of an invitation (TW-41, AC-09.7, D-338): made by whoever works on the invitations, put right by them
 * and the RSVP team while they are drafts, and shown to the family and taken back by those who may share.
 */
@Controller("projects-admin/weddings/:projectId/invitations/:invitationId/versions")
@UseGuards(WeddingsFeatureGuard)
export class InvitationVersionsController {
  constructor(
    private readonly versions: InvitationVersions,
    private readonly sharing: InvitationSharing,
  ) {}

  @Post()
  @HttpCode(201)
  @RequirePermission(`${INVITATIONS}.create`, HERE)
  @SelfAudited()
  create(
    @ZodParams(invitationParam) at: InvitationParam,
    @ZodBody(invitationVersionCreateRequest) body: InvitationVersionCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<InvitationDetail> {
    return this.versions.create(principal, access, at, body);
  }

  @Patch(":versionId")
  @RequirePermission(`${INVITATIONS}.update`, HERE)
  @SelfAudited()
  update(
    @ZodParams(versionParam) at: VersionParam,
    @ZodBody(invitationVersionUpdateRequest) body: InvitationVersionUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<InvitationDetail> {
    return this.versions.update(principal, access, at, body);
  }

  @Delete(":versionId")
  @RequirePermission(`${INVITATIONS}.delete`, HERE)
  @SelfAudited()
  remove(
    @ZodParams(versionParam) at: VersionParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<InvitationDetail> {
    return this.versions.remove(principal, access, at);
  }

  @Post(":versionId/share")
  @HttpCode(200)
  @RequirePermission(`${INVITATIONS}.share`, HERE)
  @SelfAudited()
  share(
    @ZodParams(versionParam) at: VersionParam,
    @ZodBody(versionShareRequest) body: VersionShareRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<InvitationDetail> {
    return this.sharing.share(principal, access, at, body);
  }

  @Post(":versionId/withdraw")
  @HttpCode(200)
  @RequirePermission(`${INVITATIONS}.share`, HERE)
  @SelfAudited()
  withdraw(
    @ZodParams(versionParam) at: VersionParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<InvitationDetail> {
    return this.sharing.withdraw(principal, access, at);
  }
}
