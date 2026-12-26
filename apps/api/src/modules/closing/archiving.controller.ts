import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import { archivingReason, uuid, type ArchivingReason, type WeddingArchiving } from "@ampm/core";
import { CLOSING_ITEMS } from "@ampm/policy";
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
import { ARCHIVE } from "./closing-keys.js";
import { WeddingArchivings } from "./wedding-archiving.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;

const HERE = { projectParam: "projectId" } as const;

/**
 * What becomes of a closed wedding (TW-45, Q23, D-429), behind the `wedding_day` switch. Whoever closes weddings reads it
 * and asks (permission-matrix §11, note 52); archiving, "not yet" and letting the family read it again are a Super Admin's.
 */
@Controller("projects-admin/weddings/:projectId/archiving")
@UseGuards(WeddingDayGuard)
export class ArchivingController {
  constructor(private readonly archivings: WeddingArchivings) {}

  @Get()
  @RequirePermission(`${CLOSING_ITEMS}.read`, HERE)
  read(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingArchiving> {
    return this.archivings.read(principal, access, projectId);
  }

  @Post("ask")
  @HttpCode(200)
  @RequirePermission(`${CLOSING_ITEMS}.update`, HERE)
  @SelfAudited()
  ask(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingArchiving> {
    return this.archivings.ask(principal, access, projectId);
  }

  /** Whether or not somebody asked. */
  @Post("approve")
  @HttpCode(200)
  @RequirePermission(ARCHIVE, HERE)
  @SelfAudited()
  archive(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingArchiving> {
    return this.archivings.archive(principal, access, projectId);
  }

  /** "Not yet", and why. */
  @Post("refuse")
  @HttpCode(200)
  @RequirePermission(ARCHIVE, HERE)
  @SelfAudited()
  refuse(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(archivingReason) body: ArchivingReason,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingArchiving> {
    return this.archivings.refuse(principal, access, projectId, body);
  }

  /** The family reads it again for a while, and why. */
  @Post("read-again")
  @HttpCode(200)
  @RequirePermission(ARCHIVE, HERE)
  @SelfAudited()
  readAgain(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(archivingReason) body: ArchivingReason,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingArchiving> {
    return this.archivings.letReadAgain(principal, access, projectId, body);
  }
}
