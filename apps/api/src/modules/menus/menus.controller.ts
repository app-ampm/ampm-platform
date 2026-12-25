import { Controller, Delete, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  menuCreateRequest,
  menuUpdateRequest,
  uuid,
  type MenuCreateRequest,
  type MenuDetail,
  type MenuList,
  type MenuUpdateRequest,
  type RecordRemoved,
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
import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import type { Principal } from "../../policy/principal.types.js";
import { MENUS } from "./menu-keys.js";
import { MenuSharing } from "./menu-sharing.service.js";
import { Menus } from "./menus.service.js";

const projectParam = z.object({ projectId: uuid });
const menuParam = projectParam.extend({ menuId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
type MenuParam = z.infer<typeof menuParam>;

const HERE = { projectParam: "projectId" } as const;

/**
 * What is served at a wedding's functions (TW-35, permission-matrix §5.12 "Menus, versions, items", D-378). The
 * wedding's Project Manager, its Vendor Coordinator and the Super Admin write one; the first and the last show it to
 * the family; the rest of the team on it reads. Only the Super Admin deletes one. Behind the `guests` switch.
 */
@Controller("projects-admin/weddings/:projectId/menus")
@UseGuards(GuestsFeatureGuard)
export class MenusController {
  constructor(
    private readonly menus: Menus,
    private readonly sharing: MenuSharing,
  ) {}

  @Get()
  @RequirePermission(`${MENUS}.read`, HERE)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<MenuList> {
    return this.menus.list(principal, access, projectId);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${MENUS}.create`, HERE)
  @SelfAudited()
  create(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(menuCreateRequest) body: MenuCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<MenuDetail> {
    return this.menus.create(principal, access, projectId, body);
  }

  @Get(":menuId")
  @RequirePermission(`${MENUS}.read`, HERE)
  one(
    @ZodParams(menuParam) at: MenuParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<MenuDetail> {
    return this.menus.one(principal, access, at);
  }

  @Patch(":menuId")
  @RequirePermission(`${MENUS}.update`, HERE)
  @SelfAudited()
  update(
    @ZodParams(menuParam) at: MenuParam,
    @ZodBody(menuUpdateRequest) body: MenuUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<MenuDetail> {
    return this.menus.update(principal, access, at, body);
  }

  @Delete(":menuId")
  @RequirePermission(`${MENUS}.delete`, HERE)
  @SelfAudited()
  remove(
    @ZodParams(menuParam) at: MenuParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<RecordRemoved> {
    return this.menus.remove(principal, access, at);
  }

  /** Putting one away takes it from the family, so it is for those who show it to them (§7). */
  @Post(":menuId/close")
  @HttpCode(200)
  @RequirePermission(`${MENUS}.share`, HERE)
  @SelfAudited()
  close(
    @ZodParams(menuParam) at: MenuParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<MenuDetail> {
    return this.sharing.close(principal, access, at);
  }

  @Post(":menuId/reopen")
  @HttpCode(200)
  @RequirePermission(`${MENUS}.share`, HERE)
  @SelfAudited()
  reopen(
    @ZodParams(menuParam) at: MenuParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<MenuDetail> {
    return this.sharing.reopen(principal, access, at);
  }
}
