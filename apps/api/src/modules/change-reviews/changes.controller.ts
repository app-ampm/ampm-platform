import { Controller, Get, UseGuards } from "@nestjs/common";
import { uuid, type WeddingChangeList } from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../common/request-context.js";
import { ZodParams } from "../../common/zod.js";
import { CurrentAccess, CurrentPrincipal, RequirePermission } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { ChangeReads } from "./change-reads.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;

/** A wedding's large changes (D-327), behind the `weddings` switch, for whoever reads the wedding. */
@Controller("projects-admin/weddings/:projectId/changes")
@UseGuards(WeddingsFeatureGuard)
export class ChangesController {
  constructor(private readonly reads: ChangeReads) {}

  @Get()
  @RequirePermission("projects.wedding_projects.read", { projectParam: "projectId" })
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingChangeList> {
    return this.reads.list(principal, access, projectId);
  }
}
