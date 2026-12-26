import { Controller, Delete, Get, Patch, Post, Put, UseGuards } from "@nestjs/common";
import {
  productionItemCreateRequest,
  productionItemMoveRequest,
  productionItemUpdateRequest,
  uuid,
  type ProductionItemCreateRequest,
  type ProductionItemMoveRequest,
  type ProductionItemUpdateRequest,
  type WeddingProduction,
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
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { ProductionItems, type ProductionItemAt } from "./production-items.service.js";
import { ARTISTS, PRODUCTION } from "./production-keys.js";
import { Production } from "./production.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
const itemParam = z.object({ projectId: uuid, itemId: uuid });

const HERE = { projectParam: "projectId" } as const;

/** Who performs at a wedding and what each stage needs (TW-64, D-405), and the things among it. */
@Controller("projects-admin/weddings/:projectId/production")
@UseGuards(WeddingDayGuard)
export class ProductionController {
  constructor(
    private readonly production: Production,
    private readonly items: ProductionItems,
  ) {}

  // Whoever reads the acts reads the things too (§5.8), so one right opens the page.
  @Get()
  @RequirePermission(`${ARTISTS}.read`, HERE)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProduction> {
    return this.production.list(principal, access, projectId);
  }

  @Post("items")
  @RequirePermission(`${PRODUCTION}.create`, HERE)
  @SelfAudited()
  add(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(productionItemCreateRequest) body: ProductionItemCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProduction> {
    return this.items.add(principal, access, projectId, body);
  }

  @Patch("items/:itemId")
  @RequirePermission(`${PRODUCTION}.update`, HERE)
  @SelfAudited()
  change(
    @ZodParams(itemParam) at: ProductionItemAt,
    @ZodBody(productionItemUpdateRequest) body: ProductionItemUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProduction> {
    return this.items.change(principal, access, at, body);
  }

  @Put("items/:itemId/status")
  @RequirePermission(`${PRODUCTION}.update`, HERE)
  @SelfAudited()
  move(
    @ZodParams(itemParam) at: ProductionItemAt,
    @ZodBody(productionItemMoveRequest) body: ProductionItemMoveRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProduction> {
    return this.items.move(principal, access, at, body);
  }

  @Delete("items/:itemId")
  @RequirePermission(`${PRODUCTION}.delete`, HERE)
  @SelfAudited()
  remove(
    @ZodParams(itemParam) at: ProductionItemAt,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProduction> {
    return this.items.remove(principal, access, at);
  }
}
