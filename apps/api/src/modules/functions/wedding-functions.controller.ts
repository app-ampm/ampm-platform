import { Controller, Delete, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  uuid,
  weddingFunctionCreateRequest,
  weddingFunctionLogisticsRequest,
  weddingFunctionLookRequest,
  weddingFunctionUpdateRequest,
  type FunctionOptions,
  type WeddingFunction,
  type WeddingFunctionCreateRequest,
  type WeddingFunctionList,
  type WeddingFunctionLogisticsRequest,
  type WeddingFunctionLookRequest,
  type WeddingFunctionUpdateRequest,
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
import { FunctionStatusService } from "./function-status.service.js";
import { WeddingFunctionsService } from "./wedding-functions.service.js";

const projectParam = z.object({ projectId: uuid });
const functionParam = z.object({ projectId: uuid, functionId: uuid });

type ProjectParam = z.infer<typeof projectParam>;
type FunctionParam = z.infer<typeof functionParam>;

const FUNCTIONS = "functions.functions";
const PROJECT = { projectParam: "projectId" } as const;

/**
 * A wedding's functions for its team (TW-34, TW-35), behind the `weddings` switch (permission-matrix §5.6).
 * Creative changes how a function looks and Hospitality its logistics, each through a route that takes
 * nothing else; the rest of an edit is the Project Manager's. Every write audits itself in its service's
 * transaction.
 */
@Controller("projects-admin/weddings/:projectId/functions")
@UseGuards(WeddingsFeatureGuard)
export class WeddingFunctionsController {
  constructor(
    private readonly functions: WeddingFunctionsService,
    private readonly status: FunctionStatusService,
  ) {}

  @Get()
  @RequirePermission(`${FUNCTIONS}.read`, PROJECT)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingFunctionList> {
    return this.functions.list(principal, access, projectId);
  }

  /** What the function form offers for this wedding. Above `:functionId`, which would take its name. */
  @Get("options")
  @RequirePermission(`${FUNCTIONS}.create`, PROJECT)
  options(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<FunctionOptions> {
    return this.functions.options(principal, access, projectId);
  }

  @Get(":functionId")
  @RequirePermission(`${FUNCTIONS}.read`, PROJECT)
  get(
    @ZodParams(functionParam) { projectId, functionId }: FunctionParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingFunction> {
    return this.functions.get(principal, access, projectId, functionId);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${FUNCTIONS}.create`, PROJECT)
  @SelfAudited()
  create(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(weddingFunctionCreateRequest) body: WeddingFunctionCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingFunction> {
    return this.functions.create(principal, access, projectId, body);
  }

  @Patch(":functionId")
  @RequirePermission(`${FUNCTIONS}.update`, PROJECT)
  @SelfAudited()
  update(
    @ZodParams(functionParam) { projectId, functionId }: FunctionParam,
    @ZodBody(weddingFunctionUpdateRequest) body: WeddingFunctionUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingFunction> {
    return this.functions.update(principal, access, projectId, functionId, body);
  }

  /** The theme and the dress code: Creative's part of a function. */
  @Patch(":functionId/look")
  @RequirePermission(`${FUNCTIONS}.update`, { ...PROJECT, fields: ["theme", "dress_code"] })
  @SelfAudited()
  updateLook(
    @ZodParams(functionParam) { projectId, functionId }: FunctionParam,
    @ZodBody(weddingFunctionLookRequest) body: WeddingFunctionLookRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingFunction> {
    return this.functions.update(principal, access, projectId, functionId, body);
  }

  /** The logistics notes: Hospitality's part of a function. */
  @Patch(":functionId/logistics")
  @RequirePermission(`${FUNCTIONS}.update`, { ...PROJECT, fields: ["logistics_notes"] })
  @SelfAudited()
  updateLogistics(
    @ZodParams(functionParam) { projectId, functionId }: FunctionParam,
    @ZodBody(weddingFunctionLogisticsRequest) body: WeddingFunctionLogisticsRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingFunction> {
    return this.functions.update(principal, access, projectId, functionId, body);
  }

  @Post(":functionId/confirm")
  @HttpCode(200)
  @RequirePermission("functions.function_status.update", PROJECT)
  @SelfAudited()
  confirm(
    @ZodParams(functionParam) { projectId, functionId: id }: FunctionParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingFunction> {
    return this.status.move(principal, access, { projectId, id }, "confirmed");
  }

  /** Final: the record stays with its date, and takes no more changes (AC-07.4). */
  @Post(":functionId/cancel")
  @HttpCode(200)
  @RequirePermission("functions.function_status.update", PROJECT)
  @SelfAudited()
  cancel(
    @ZodParams(functionParam) { projectId, functionId: id }: FunctionParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingFunction> {
    return this.status.move(principal, access, { projectId, id }, "cancelled");
  }

  /** Takes off one added by mistake, while it is still planned; answers with those left. */
  @Delete(":functionId")
  @RequirePermission(`${FUNCTIONS}.delete`, PROJECT)
  @SelfAudited()
  remove(
    @ZodParams(functionParam) { projectId, functionId }: FunctionParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingFunctionList> {
    return this.functions.remove(principal, access, projectId, functionId);
  }
}
