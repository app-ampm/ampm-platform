import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  uuid,
  weddingProjectLinkChoice,
  type WeddingClientRecords,
  type WeddingProjectLinkChoice,
  type WeddingProjectLinkedCounts,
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
import { LaterRecords } from "./later-records.service.js";

const projectParam = z.object({ projectId: uuid });
const PROJECT = { projectParam: "projectId" } as const;

/**
 * The client's records on no wedding yet, for one of their weddings to take (TW-32, D-347), behind the
 * `weddings` switch. Whoever may edit the wedding reads and adds them, as whoever makes one does on the
 * create page. The write audits itself in its service's transaction.
 */
@Controller("projects-admin/weddings/:projectId/records")
@UseGuards(WeddingsFeatureGuard)
export class LaterRecordsController {
  constructor(private readonly records: LaterRecords) {}

  @Get()
  @RequirePermission("projects.wedding_projects.update", PROJECT)
  open(
    @ZodParams(projectParam) { projectId }: { projectId: string },
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingClientRecords> {
    return this.records.open(principal, access, projectId);
  }

  @Post()
  @HttpCode(200)
  @RequirePermission("projects.wedding_projects.update", PROJECT)
  @SelfAudited()
  add(
    @ZodParams(projectParam) { projectId }: { projectId: string },
    @ZodBody(weddingProjectLinkChoice) body: WeddingProjectLinkChoice,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProjectLinkedCounts> {
    return this.records.add(principal, access, projectId, body);
  }
}
