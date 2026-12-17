import { Controller, Get, HttpCode, Patch, Post } from "@nestjs/common";
import {
  planCreateRequest,
  planUpdateRequest,
  uuid,
  type PlanAdminList,
  type PlanAdminView,
  type PlanCreateRequest,
  type PlanUpdateRequest,
} from "@ampm/core";
import { z } from "zod";

import { ZodBody, ZodParams } from "../../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../../policy/decorators.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { PlanAdminService } from "./plan-admin.service.js";

const idParam = z.object({ id: uuid });

/**
 * Plan administration (TW-92, D-219; permission-matrix §5.2 "Plans and plan modules"): SA creates,
 * edits, publishes and retires; SM and FA read. The public catalogue stays `GET /crm/plans`.
 */
@Controller("crm/admin/plans")
export class PlanAdminController {
  constructor(private readonly plans: PlanAdminService) {}

  @Get()
  @RequirePermission("crm.plans.read")
  list(): Promise<PlanAdminList> {
    return this.plans.list();
  }

  @Get(":id")
  @RequirePermission("crm.plans.read")
  get(@ZodParams(idParam) params: { id: string }): Promise<PlanAdminView> {
    return this.plans.get(params.id);
  }

  @Post()
  @RequirePermission("crm.plans.create")
  @SelfAudited()
  create(
    @ZodBody(planCreateRequest) body: PlanCreateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<PlanAdminView> {
    return this.plans.create(body, staffId(principal));
  }

  @Patch(":id")
  @RequirePermission("crm.plans.update")
  @SelfAudited()
  update(
    @ZodParams(idParam) params: { id: string },
    @ZodBody(planUpdateRequest) body: PlanUpdateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<PlanAdminView> {
    return this.plans.update(params.id, body, staffId(principal));
  }

  @Post(":id/publish")
  @HttpCode(200)
  @RequirePermission("crm.plans.update")
  @SelfAudited()
  publish(
    @ZodParams(idParam) params: { id: string },
    @CurrentPrincipal() principal: Principal,
  ): Promise<PlanAdminView> {
    return this.plans.publish(params.id, staffId(principal));
  }

  @Post(":id/retire")
  @HttpCode(200)
  @RequirePermission("crm.plans.update")
  @SelfAudited()
  retire(
    @ZodParams(idParam) params: { id: string },
    @CurrentPrincipal() principal: Principal,
  ): Promise<PlanAdminView> {
    return this.plans.retire(params.id, staffId(principal));
  }
}
