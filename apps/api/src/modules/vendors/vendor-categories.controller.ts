import { Controller, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  vendorCategoryCreateRequest,
  vendorCategoryUpdateRequest,
  uuid,
  type VendorCategoryCreateRequest,
  type VendorCategoryList,
  type VendorCategoryUpdateRequest,
  type VendorCategoryView,
} from "@ampm/core";
import { z } from "zod";

import { ZodBody, ZodParams } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../policy/decorators.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { VendorCategoriesService } from "./vendor-categories.service.js";

const idParam = z.object({ id: uuid });
type IdParam = z.infer<typeof idParam>;

/**
 * What vendors do for a wedding (permission-matrix §5.8): the whole team reads the categories, the Vendor
 * Coordinator and the Super Admin keep them. A category is retired, never deleted. Behind the `weddings` switch.
 */
@Controller("vendors-admin/categories")
@UseGuards(WeddingsFeatureGuard)
export class VendorCategoriesController {
  constructor(private readonly categories: VendorCategoriesService) {}

  @Get()
  @RequirePermission("vendors.vendor_categories.read")
  list(): Promise<VendorCategoryList> {
    return this.categories.list();
  }

  @Post()
  @HttpCode(201)
  @RequirePermission("vendors.vendor_categories.create")
  @SelfAudited()
  create(
    @ZodBody(vendorCategoryCreateRequest) body: VendorCategoryCreateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorCategoryView> {
    return this.categories.create(body, staffId(principal));
  }

  @Patch(":id")
  @RequirePermission("vendors.vendor_categories.update")
  @SelfAudited()
  update(
    @ZodParams(idParam) { id }: IdParam,
    @ZodBody(vendorCategoryUpdateRequest) body: VendorCategoryUpdateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorCategoryView> {
    return this.categories.update(id, body, staffId(principal));
  }
}
