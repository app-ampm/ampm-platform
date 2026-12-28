import { Controller, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  uuid,
  weddingAccountSearchQuery,
  weddingHoldRequest,
  weddingProjectCreateRequest,
  weddingProjectListQuery,
  weddingProjectUpdateRequest,
  type WeddingAccountOptionList,
  type WeddingAccountSearchQuery,
  type WeddingAccountSetup,
  type WeddingHoldRequest,
  type WeddingLeadOptionList,
  type WeddingProjectCounts,
  type WeddingProjectCreateRequest,
  type WeddingProjectCreateResponse,
  type WeddingProjectListQuery,
  type WeddingProjectPage,
  type WeddingProjectStaffView,
  type WeddingProjectUpdateRequest,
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
import type { Principal } from "../../policy/principal.types.js";
import { WeddingCreate } from "./wedding-create.service.js";
import { WeddingProjectsService } from "./wedding-projects.service.js";
import { WeddingSetupService } from "./wedding-setup.service.js";
import { WeddingStatusService } from "./wedding-status.service.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";

const accountParam = z.object({ accountId: uuid });
const projectParam = z.object({ projectId: uuid });

/**
 * Weddings as staff work them (TW-30 list, TW-31 create, TW-32 one wedding; permission-matrix §5.5), all
 * behind the `weddings` switch. A list or a create names no wedding, so a Project Manager's grant on their
 * own weddings passes there and the service narrows to them; one wedding's routes name it. The writes
 * audit themselves in their service's transaction.
 */
@Controller("projects-admin/weddings")
@UseGuards(WeddingsFeatureGuard)
export class WeddingProjectsController {
  constructor(
    private readonly weddings: WeddingProjectsService,
    private readonly creation: WeddingCreate,
    private readonly setup: WeddingSetupService,
    private readonly status: WeddingStatusService,
  ) {}

  @Get()
  @RequirePermission("projects.wedding_projects.read", { acrossProjects: true })
  list(
    @ZodQuery(weddingProjectListQuery) query: WeddingProjectListQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProjectPage> {
    return this.weddings.list(principal, access, query);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission("projects.wedding_projects.create", { acrossProjects: true })
  @SelfAudited()
  create(
    @ZodBody(weddingProjectCreateRequest) body: WeddingProjectCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProjectCreateResponse> {
    return this.creation.create(principal, access, body);
  }

  /** How many weddings each way of looking at the list holds, for the chips over it. */
  @Get("counts")
  @RequirePermission("projects.wedding_projects.read", { acrossProjects: true })
  counts(
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProjectCounts> {
    return this.weddings.counts(principal, access);
  }

  /** The create screen's client picker: a Project Manager finds the clients given to them. Declared before `:projectId`, so "setup" is never read as an id. */
  @Get("setup/accounts")
  @RequirePermission("projects.wedding_projects.create", { acrossProjects: true })
  accounts(
    @ZodQuery(weddingAccountSearchQuery) query: WeddingAccountSearchQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingAccountOptionList> {
    return this.setup.searchAccounts(principal, access, query.search);
  }

  /** One client's rough dates, and the records a new wedding would take with it. */
  @Get("setup/accounts/:accountId")
  @RequirePermission("projects.wedding_projects.create", { acrossProjects: true })
  account(
    @ZodParams(accountParam) params: { accountId: string },
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingAccountSetup> {
    return this.setup.forAccount(principal, access, params.accountId);
  }

  /** Who can be given a wedding to lead. */
  @Get("setup/leads")
  @RequirePermission("projects.wedding_projects.create", { acrossProjects: true })
  leads(): Promise<WeddingLeadOptionList> {
    return this.setup.leads();
  }

  @Get(":projectId")
  @RequirePermission("projects.wedding_projects.read", { projectParam: "projectId" })
  get(
    @ZodParams(projectParam) params: { projectId: string },
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProjectStaffView> {
    return this.weddings.get(principal, access, params.projectId);
  }

  @Patch(":projectId")
  @RequirePermission("projects.wedding_projects.update", { projectParam: "projectId" })
  @SelfAudited()
  update(
    @ZodParams(projectParam) params: { projectId: string },
    @ZodBody(weddingProjectUpdateRequest) body: WeddingProjectUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProjectStaffView> {
    return this.weddings.update(principal, access, params.projectId, body);
  }

  /** Setup is done: the planning begins (matrix §7, D-307). */
  @Post(":projectId/start-planning")
  @HttpCode(200)
  @RequirePermission("projects.wedding_projects.update", { projectParam: "projectId" })
  @SelfAudited()
  startPlanning(
    @ZodParams(projectParam) params: { projectId: string },
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProjectStaffView> {
    return this.status.startPlanning(principal, access, params.projectId);
  }

  /** The plans go to the family for their yes (matrix §7, D-318). */
  @Post(":projectId/start-approvals")
  @HttpCode(200)
  @RequirePermission("projects.wedding_projects.update", { projectParam: "projectId" })
  @SelfAudited()
  startApprovals(
    @ZodParams(projectParam) params: { projectId: string },
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProjectStaffView> {
    return this.status.startApprovals(principal, access, params.projectId);
  }

  /** The key approvals are in, so the wedding gets ready (matrix §7, D-318). */
  @Post(":projectId/get-ready")
  @HttpCode(200)
  @RequirePermission("projects.wedding_projects.update", { projectParam: "projectId" })
  @SelfAudited()
  getReady(
    @ZodParams(projectParam) params: { projectId: string },
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProjectStaffView> {
    return this.status.getReady(principal, access, params.projectId);
  }

  /** Pauses the wedding with a reason; its family can read it but change nothing until it resumes. */
  @Post(":projectId/hold")
  @HttpCode(200)
  @RequirePermission("projects.wedding_projects.update", { projectParam: "projectId" })
  @SelfAudited()
  hold(
    @ZodParams(projectParam) params: { projectId: string },
    @ZodBody(weddingHoldRequest) body: WeddingHoldRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProjectStaffView> {
    return this.status.hold(principal, access, params.projectId, body);
  }

  /** Takes the wedding off hold, back to the status it had. */
  @Post(":projectId/resume")
  @HttpCode(200)
  @RequirePermission("projects.wedding_projects.update", { projectParam: "projectId" })
  @SelfAudited()
  resume(
    @ZodParams(projectParam) params: { projectId: string },
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProjectStaffView> {
    return this.status.resume(principal, access, params.projectId);
  }
}
