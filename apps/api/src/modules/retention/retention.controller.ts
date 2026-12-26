import { Controller, Get, Header, HttpCode, Post } from "@nestjs/common";
import {
  retentionApproval,
  retentionKeep,
  type RetentionApproval,
  type RetentionKeep,
  type RetentionProposals,
  type RetentionResult,
} from "@ampm/core";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { RETENTION } from "../../common/rate-limit/route-limits.js";
import { ZodBody } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { RetentionService } from "./retention.service.js";

const KEY = "closure.approve_retention_deletion_proposed.approve";

/**
 * What was kept long enough, for the Super Admin who alone may let it go (permission-matrix §5.15, D-395). It is behind no
 * switch: what AMPM has kept has to go in time, whether or not weddings and their guests are still switched on.
 */
@Controller("admin/retention")
export class RetentionController {
  constructor(private readonly retention: RetentionService) {}

  @Get()
  @RequirePermission(KEY)
  @RateLimit(RETENTION)
  @Header("Cache-Control", "no-store")
  list(): Promise<RetentionProposals> {
    return this.retention.list();
  }

  /** They go for good. */
  @Post("approve")
  @RequirePermission(KEY)
  @RateLimit(RETENTION)
  @HttpCode(200)
  @SelfAudited()
  approve(
    @ZodBody(retentionApproval) body: RetentionApproval,
    @CurrentPrincipal() principal: Principal,
  ): Promise<RetentionResult> {
    return this.retention.approve(body, principal);
  }

  /** They stay a while longer, and why. */
  @Post("keep")
  @RequirePermission(KEY)
  @RateLimit(RETENTION)
  @HttpCode(200)
  @SelfAudited()
  keep(
    @ZodBody(retentionKeep) body: RetentionKeep,
    @CurrentPrincipal() principal: Principal,
  ): Promise<RetentionResult> {
    return this.retention.keep(body, principal);
  }
}
