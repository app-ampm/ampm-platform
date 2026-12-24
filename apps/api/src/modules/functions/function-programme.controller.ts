import { Controller, Delete, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  programmeItemCreateRequest,
  programmeItemUpdateRequest,
  uuid,
  type FunctionProgramme,
  type ProgrammeItemCreateRequest,
  type ProgrammeItemUpdateRequest,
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
import { FunctionProgrammeService } from "./function-programme.service.js";

const functionParam = z.object({ projectId: uuid, functionId: uuid });
const itemParam = functionParam.extend({ itemId: uuid });

type FunctionParam = z.infer<typeof functionParam>;
type ItemParam = z.infer<typeof itemParam>;

const ITEMS = "functions.programme_items";
const PROJECT = { projectParam: "projectId" } as const;

/**
 * A function's programme for the wedding's team (TW-35), behind the `weddings` switch (permission-matrix
 * §5.6). Whether a line is shared with the family is a right of its own, asked by the service. Every write
 * answers with the programme as it then stands, and audits itself in its service's transaction.
 */
@Controller("projects-admin/weddings/:projectId/functions/:functionId/programme")
@UseGuards(WeddingsFeatureGuard)
export class FunctionProgrammeController {
  constructor(private readonly programme: FunctionProgrammeService) {}

  @Get()
  @RequirePermission(`${ITEMS}.read`, PROJECT)
  list(
    @ZodParams(functionParam) params: FunctionParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<FunctionProgramme> {
    return this.programme.list(principal, access, params);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${ITEMS}.create`, PROJECT)
  @SelfAudited()
  add(
    @ZodParams(functionParam) params: FunctionParam,
    @ZodBody(programmeItemCreateRequest) body: ProgrammeItemCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<FunctionProgramme> {
    return this.programme.add(principal, access, params, body);
  }

  @Patch(":itemId")
  @RequirePermission(`${ITEMS}.update`, PROJECT)
  @SelfAudited()
  update(
    @ZodParams(itemParam) params: ItemParam,
    @ZodBody(programmeItemUpdateRequest) body: ProgrammeItemUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<FunctionProgramme> {
    return this.programme.update(principal, access, params, body);
  }

  @Delete(":itemId")
  @RequirePermission(`${ITEMS}.delete`, PROJECT)
  @SelfAudited()
  remove(
    @ZodParams(itemParam) params: ItemParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<FunctionProgramme> {
    return this.programme.remove(principal, access, params);
  }
}
