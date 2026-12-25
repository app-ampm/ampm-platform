import { Controller, HttpCode, Post, Req, UseGuards } from "@nestjs/common";
import {
  GUEST_IMPORT_MAX_BYTES,
  guestImportFileQuery,
  guestImportPlan,
  uuid,
  type GuestImportCheck,
  type GuestImportFile,
  type GuestImportFileQuery,
  type GuestImportPlan,
  type GuestImportResult,
} from "@ampm/core";
import type { Request } from "express";
import { z } from "zod";

import { octetStreamBody, readBoundedBody } from "../../../common/bounded-body.js";
import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { UPLOADS } from "../../../common/rate-limit/route-limits.js";
import type { Access } from "../../../common/request-context.js";
import { UploadRoute } from "../../../common/upload-slot/upload-route.decorator.js";
import { ZodBody, ZodParams, ZodQuery } from "../../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../../policy/guests-feature.guard.js";
import type { Principal } from "../../../policy/principal.types.js";
import { GuestImports } from "./guest-import.service.js";

const projectParam = z.object({ projectId: uuid });
const importParam = projectParam.extend({ importId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
type ImportParam = z.infer<typeof importParam>;

const IMPORT = "admin.import_jobs.create";
/** Every route here is about guests alone, so a right to import only those reaches all of it. */
const GUESTS_OF_WEDDING = { projectParam: "projectId", subject: "guest" } as const;

/**
 * Guests from a family's own file (TW-58, permission-matrix §5.1 "Import jobs", D-360), behind the `guests` switch:
 * the file as raw bytes, read only after every check that needs none of it; then the plan, checked as often as the
 * team likes; then the adding.
 */
@Controller("projects-admin/weddings/:projectId/guest-imports")
@UseGuards(GuestsFeatureGuard)
export class GuestImportController {
  constructor(private readonly imports: GuestImports) {}

  @Post()
  @RequirePermission(IMPORT, GUESTS_OF_WEDDING)
  @UploadRoute()
  @HttpCode(201)
  @SelfAudited()
  async read(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodQuery(guestImportFileQuery) query: GuestImportFileQuery,
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestImportFile> {
    await this.imports.assertTakesGuests(principal, access, projectId);
    const bytes = await readBoundedBody(req, octetStreamBody(GUEST_IMPORT_MAX_BYTES));
    return this.imports.read(principal, projectId, bytes, query);
  }

  @Post(":importId/check")
  @RequirePermission(IMPORT, GUESTS_OF_WEDDING)
  @HttpCode(200)
  @SelfAudited()
  check(
    @ZodParams(importParam) ref: ImportParam,
    @ZodBody(guestImportPlan) plan: GuestImportPlan,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestImportCheck> {
    return this.imports.check(principal, access, ref, plan);
  }

  @Post(":importId/add")
  @RequirePermission(IMPORT, GUESTS_OF_WEDDING)
  @RateLimit(UPLOADS)
  @HttpCode(200)
  @SelfAudited()
  add(
    @ZodParams(importParam) ref: ImportParam,
    @ZodBody(guestImportPlan) plan: GuestImportPlan,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestImportResult> {
    return this.imports.add(principal, access, ref, plan);
  }
}
