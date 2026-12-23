import { Controller, Get, UseGuards } from "@nestjs/common";
import { uuid, type LateWeddingList, type WeddingLate } from "@ampm/core";
import { z } from "zod";

import { ZodParams } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { WeddingLateReads } from "./wedding-late.service.js";

const projectParam = z.object({ projectId: uuid });

const READ_WEDDINGS = "projects.wedding_projects.read";

/**
 * What is late (TW-01, TW-32, D-340), over every wedding the caller reads and on one of them, behind the `weddings`
 * switch. Whoever opens a wedding may ask; what of it is late to them, `WeddingLateReads` says part by part.
 */
@Controller("projects-admin")
@UseGuards(WeddingsFeatureGuard)
export class WeddingLateController {
  constructor(private readonly late: WeddingLateReads) {}

  @Get("late")
  @RequirePermission(READ_WEDDINGS, { acrossProjects: true })
  everywhere(@CurrentPrincipal() principal: Principal): Promise<LateWeddingList> {
    return this.late.everywhere(principal);
  }

  @Get("weddings/:projectId/late")
  @RequirePermission(READ_WEDDINGS, { projectParam: "projectId" })
  one(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<WeddingLate> {
    return this.late.on(principal, projectId);
  }
}
