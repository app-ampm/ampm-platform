import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import { uuid, type WeddingPhoneClashes } from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../common/request-context.js";
import { ZodParams } from "../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { PhoneClashes } from "./phone-clashes.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
const clashParam = projectParam.extend({ changeId: uuid });
type ClashParam = z.infer<typeof clashParam>;

/** Whoever changes the wedding itself runs it: the Project Manager on it, and a Super Admin (permission-matrix, note 44). */
const RUNS_IT = "projects.wedding_projects.update";
const HERE = { projectParam: "projectId" } as const;

/** What the team's phones sent that wasn't taken (D-415), behind the `wedding_day` switch. Never a family's. */
@Controller("projects-admin/weddings/:projectId/phone-clashes")
@UseGuards(WeddingDayGuard)
export class PhoneClashesController {
  constructor(private readonly clashes: PhoneClashes) {}

  @Get()
  @RequirePermission(RUNS_IT, HERE)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPhoneClashes> {
    return this.clashes.list(principal, access, projectId);
  }

  @Post(":changeId/looked")
  @HttpCode(200)
  @RequirePermission(RUNS_IT, HERE)
  @SelfAudited()
  looked(
    @ZodParams(clashParam) at: ClashParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPhoneClashes> {
    return this.clashes.looked(principal, access, at);
  }
}
