import { Controller, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  functionTypeCreateRequest,
  functionTypeUpdateRequest,
  uuid,
  type FunctionTypeCreateRequest,
  type FunctionTypeList,
  type FunctionTypeUpdateRequest,
  type FunctionTypeView,
} from "@ampm/core";
import { z } from "zod";

import { ZodBody, ZodParams } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../policy/decorators.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { FunctionTypesService } from "./function-types.service.js";

const idParam = z.object({ id: uuid });
type IdParam = z.infer<typeof idParam>;

/**
 * The kinds of function (TW-93), reference data like the lead sources and under the same configuration
 * permission (permission-matrix §5.1): the Super Admin reads and writes them, Finance reads them. Behind the
 * `weddings` switch, as nothing else uses them.
 */
@Controller("projects-admin/function-types")
@UseGuards(WeddingsFeatureGuard)
export class FunctionTypesController {
  constructor(private readonly types: FunctionTypesService) {}

  @Get()
  @RequirePermission("admin.configurations.read")
  list(): Promise<FunctionTypeList> {
    return this.types.list();
  }

  @Post()
  @HttpCode(201)
  @RequirePermission("admin.configurations.create")
  @SelfAudited()
  create(
    @ZodBody(functionTypeCreateRequest) body: FunctionTypeCreateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<FunctionTypeView> {
    return this.types.create(body, staffId(principal));
  }

  @Patch(":id")
  @RequirePermission("admin.configurations.update")
  @SelfAudited()
  update(
    @ZodParams(idParam) { id }: IdParam,
    @ZodBody(functionTypeUpdateRequest) body: FunctionTypeUpdateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<FunctionTypeView> {
    return this.types.update(id, body, staffId(principal));
  }
}
