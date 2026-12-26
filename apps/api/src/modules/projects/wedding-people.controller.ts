import { Controller, Delete, Get, HttpCode, Post, Put, UseGuards } from "@nestjs/common";
import {
  uuid,
  weddingRepresentativeAddRequest,
  weddingTeamAddRequest,
  weddingTeamIdentityRequest,
  type WeddingFamily,
  type WeddingFamilyInviteResponse,
  type WeddingFamilyOptionList,
  type WeddingRepresentativeAddRequest,
  type WeddingTeam,
  type WeddingTeamAddRequest,
  type WeddingTeamIdentityRequest,
  type WeddingTeamOptionList,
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
import { WeddingFamilyService } from "./wedding-family.service.js";
import { WeddingTeamService } from "./wedding-team.service.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";

const projectParam = z.object({ projectId: uuid });
const personParam = z.object({ projectId: uuid, userId: uuid });

type ProjectParam = z.infer<typeof projectParam>;
type PersonParam = z.infer<typeof personParam>;

const FAMILY = "projects.project_members_client_users";
const PROJECT = { projectParam: "projectId" } as const;

/**
 * The people on a wedding (TW-33, D-309), behind the `weddings` switch: AMPM's team and the family's two
 * representatives, two rows of permission-matrix §5.5 with their own grants. Every write answers with the
 * list as it then stands, and audits itself in its service's transaction.
 */
@Controller("projects-admin/weddings/:projectId")
@UseGuards(WeddingsFeatureGuard)
export class WeddingPeopleController {
  constructor(
    private readonly team: WeddingTeamService,
    private readonly family: WeddingFamilyService,
  ) {}

  @Get("team")
  @RequirePermission("projects.members.read", PROJECT)
  listTeam(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingTeam> {
    return this.team.list(principal, access, projectId);
  }

  @Get("team/options")
  @RequirePermission("projects.members.create", PROJECT)
  teamOptions(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingTeamOptionList> {
    return this.team.options(principal, access, projectId);
  }

  @Post("team")
  @HttpCode(201)
  @RequirePermission("projects.members.create", PROJECT)
  @SelfAudited()
  addToTeam(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(weddingTeamAddRequest) { userId }: WeddingTeamAddRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingTeam> {
    return this.team.add(principal, access, projectId, userId);
  }

  @Delete("team/:userId")
  @RequirePermission("projects.members.delete", PROJECT)
  @SelfAudited()
  removeFromTeam(
    @ZodParams(personParam) { projectId, userId }: PersonParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingTeam> {
    return this.team.remove(principal, access, projectId, userId);
  }

  /** The permission is given by whoever changes what a role may do, not by whoever puts people on a team (P-5). */
  @Put("team/:userId/identity")
  @RequirePermission("admin.roles.update")
  @SelfAudited()
  letOpenIdentity(
    @ZodParams(personParam) ref: PersonParam,
    @ZodBody(weddingTeamIdentityRequest) { isAllowed }: WeddingTeamIdentityRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingTeam> {
    return this.team.letOpenIdentity(principal, access, ref, isAllowed);
  }

  @Get("family")
  @RequirePermission(`${FAMILY}.read`, PROJECT)
  listFamily(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingFamily> {
    return this.family.list(principal, access, projectId);
  }

  @Get("family/options")
  @RequirePermission(`${FAMILY}.create`, PROJECT)
  familyOptions(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingFamilyOptionList> {
    return this.family.options(principal, access, projectId);
  }

  @Post("family")
  @HttpCode(201)
  @RequirePermission(`${FAMILY}.create`, PROJECT)
  @SelfAudited()
  addToFamily(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(weddingRepresentativeAddRequest) body: WeddingRepresentativeAddRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingFamilyInviteResponse> {
    return this.family.add(principal, access, projectId, body);
  }

  @Post("family/:userId/invite-again")
  @HttpCode(200)
  @RequirePermission(`${FAMILY}.update`, PROJECT)
  @SelfAudited()
  inviteAgain(
    @ZodParams(personParam) { projectId, userId }: PersonParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingFamilyInviteResponse> {
    return this.family.inviteAgain(principal, access, projectId, userId);
  }

  @Delete("family/:userId")
  @RequirePermission(`${FAMILY}.delete`, PROJECT)
  @SelfAudited()
  removeFromFamily(
    @ZodParams(personParam) { projectId, userId }: PersonParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingFamily> {
    return this.family.remove(principal, access, projectId, userId);
  }
}
