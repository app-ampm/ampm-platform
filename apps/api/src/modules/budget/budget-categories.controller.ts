import { Controller, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  budgetCategoryCreateRequest,
  budgetCategoryUpdateRequest,
  uuid,
  type BudgetCategoryCreateRequest,
  type BudgetCategoryList,
  type BudgetCategoryUpdateRequest,
  type BudgetCategoryView,
} from "@ampm/core";
import { z } from "zod";

import { ZodBody, ZodParams } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../policy/decorators.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { BudgetCategoriesService } from "./budget-categories.service.js";

const idParam = z.object({ id: uuid });
type IdParam = z.infer<typeof idParam>;

/**
 * What a wedding's budget is sorted by (permission-matrix §5.7): the whole team reads the categories, Finance
 * and the Super Admin keep them. Behind the `weddings` switch, as nothing else uses them.
 */
@Controller("projects-admin/budget-categories")
@UseGuards(WeddingsFeatureGuard)
export class BudgetCategoriesController {
  constructor(private readonly categories: BudgetCategoriesService) {}

  @Get()
  @RequirePermission("budget.budget_categories.read")
  list(): Promise<BudgetCategoryList> {
    return this.categories.list();
  }

  @Post()
  @HttpCode(201)
  @RequirePermission("budget.budget_categories.create")
  @SelfAudited()
  create(
    @ZodBody(budgetCategoryCreateRequest) body: BudgetCategoryCreateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<BudgetCategoryView> {
    return this.categories.create(body, staffId(principal));
  }

  @Patch(":id")
  @RequirePermission("budget.budget_categories.update")
  @SelfAudited()
  update(
    @ZodParams(idParam) { id }: IdParam,
    @ZodBody(budgetCategoryUpdateRequest) body: BudgetCategoryUpdateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<BudgetCategoryView> {
    return this.categories.update(id, body, staffId(principal));
  }
}
