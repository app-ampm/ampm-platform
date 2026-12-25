import { Controller, Delete, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  menuVersionCreateRequest,
  menuVersionUpdateRequest,
  uuid,
  versionShareRequest,
  type MenuDetail,
  type MenuVersionCreateRequest,
  type MenuVersionUpdateRequest,
  type VersionShareRequest,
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
import { MenuVersions } from "./menu-versions.service.js";

const menuParam = z.object({ projectId: uuid, menuId: uuid });
const versionParam = menuParam.extend({ versionId: uuid });
type MenuParam = z.infer<typeof menuParam>;
type VersionParam = z.infer<typeof versionParam>;

const HERE = { projectParam: "projectId" } as const;

/**
 * The versions of a menu (TW-35, D-378): written by whoever writes the menus while they are drafts, and shown to the
 * family and taken back by those who may share.
 */
@Controller("projects-admin/weddings/:projectId/menus/:menuId/versions")
@UseGuards(GuestsFeatureGuard)
export class MenuVersionsController {
  constructor(
    private readonly versions: MenuVersions,
    private readonly sharing: MenuSharing,
  ) {}

  @Post()
  @HttpCode(201)
  @RequirePermission(`${MENUS}.create`, HERE)
  @SelfAudited()
  create(
    @ZodParams(menuParam) at: MenuParam,
    @ZodBody(menuVersionCreateRequest) body: MenuVersionCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<MenuDetail> {
    return this.versions.create(principal, access, at, body);
  }

  @Patch(":versionId")
  @RequirePermission(`${MENUS}.update`, HERE)
  @SelfAudited()
  update(
    @ZodParams(versionParam) at: VersionParam,
    @ZodBody(menuVersionUpdateRequest) body: MenuVersionUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<MenuDetail> {
    return this.versions.update(principal, access, at, body);
  }

  @Delete(":versionId")
  @RequirePermission(`${MENUS}.delete`, HERE)
  @SelfAudited()
  remove(
    @ZodParams(versionParam) at: VersionParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<MenuDetail> {
    return this.versions.remove(principal, access, at);
  }

  @Post(":versionId/share")
  @HttpCode(200)
  @RequirePermission(`${MENUS}.share`, HERE)
  @SelfAudited()
  share(
    @ZodParams(versionParam) at: VersionParam,
    @ZodBody(versionShareRequest) body: VersionShareRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<MenuDetail> {
    return this.sharing.share(principal, access, at, body);
  }

  @Post(":versionId/withdraw")
  @HttpCode(200)
  @RequirePermission(`${MENUS}.share`, HERE)
  @SelfAudited()
  withdraw(
    @ZodParams(versionParam) at: VersionParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<MenuDetail> {
    return this.sharing.withdraw(principal, access, at);
  }
}
