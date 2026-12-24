import { Controller, Delete, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  designCreateRequest,
  designUpdateRequest,
  uuid,
  type DesignCreateRequest,
  type DesignDetail,
  type DesignList,
  type DesignPeople,
  type RecordRemoved,
  type DesignUpdateRequest,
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
import { DESIGNS } from "./design-keys.js";
import { DesignSharing } from "./design-sharing.service.js";
import { Designs } from "./designs.service.js";

const projectParam = z.object({ projectId: uuid });
const designParam = z.object({ projectId: uuid, designId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
type DesignParam = z.infer<typeof designParam>;

const HERE = { projectParam: "projectId" } as const;

/**
 * What AMPM designs for a wedding (TW-40, permission-matrix §5.9 "Design items and versions", D-336). The creative
 * lead, the wedding's Project Manager and the Super Admin work on the designs; the rest of its team reads them. Only
 * the creative lead and the Super Admin delete one. Behind the `weddings` switch.
 */
@Controller("projects-admin/weddings/:projectId/designs")
@UseGuards(WeddingsFeatureGuard)
export class DesignsController {
  constructor(
    private readonly designs: Designs,
    private readonly sharing: DesignSharing,
  ) {}

  @Get()
  @RequirePermission(`${DESIGNS}.read`, HERE)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DesignList> {
    return this.designs.list(principal, access, projectId);
  }

  /** Whom a design can be given to, for whoever gives one. */
  @Get("people")
  @RequirePermission(`${DESIGNS}.create`, HERE)
  people(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DesignPeople> {
    return this.designs.people(principal, access, projectId);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${DESIGNS}.create`, HERE)
  @SelfAudited()
  create(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(designCreateRequest) body: DesignCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DesignDetail> {
    return this.designs.create(principal, access, projectId, body);
  }

  @Get(":designId")
  @RequirePermission(`${DESIGNS}.read`, HERE)
  one(
    @ZodParams(designParam) at: DesignParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DesignDetail> {
    return this.designs.one(principal, access, at);
  }

  @Patch(":designId")
  @RequirePermission(`${DESIGNS}.update`, HERE)
  @SelfAudited()
  update(
    @ZodParams(designParam) at: DesignParam,
    @ZodBody(designUpdateRequest) body: DesignUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DesignDetail> {
    return this.designs.update(principal, access, at, body);
  }

  @Delete(":designId")
  @RequirePermission(`${DESIGNS}.delete`, HERE)
  @SelfAudited()
  remove(
    @ZodParams(designParam) at: DesignParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<RecordRemoved> {
    return this.designs.remove(principal, access, at);
  }

  @Post(":designId/archive")
  @HttpCode(200)
  @RequirePermission(`${DESIGNS}.update`, HERE)
  @SelfAudited()
  archive(
    @ZodParams(designParam) at: DesignParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DesignDetail> {
    return this.sharing.archive(principal, access, at);
  }

  @Post(":designId/restore")
  @HttpCode(200)
  @RequirePermission(`${DESIGNS}.update`, HERE)
  @SelfAudited()
  restore(
    @ZodParams(designParam) at: DesignParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DesignDetail> {
    return this.sharing.restore(principal, access, at);
  }
}
