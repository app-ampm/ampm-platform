import { Controller, Get, HttpCode, Post, Req, UseGuards } from "@nestjs/common";
import {
  documentTypeMaxBytes,
  familyFileUploadQuery,
  uuid,
  type DocumentLinkView,
  type FamilyFileList,
  type FamilyFileUploadQuery,
} from "@ampm/core";
import type { Request } from "express";
import { z } from "zod";

import { octetStreamBody, readBoundedBody } from "../../common/bounded-body.js";
import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS } from "../../common/rate-limit/route-limits.js";
import { UploadRoute } from "../../common/upload-slot/upload-route.decorator.js";
import { ZodParams, ZodQuery } from "../../common/zod.js";
import { CallerChecked, CurrentPrincipal, FAMILY, SelfAudited } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { FamilyFiles } from "./family-files.service.js";

const projectParam = z.object({ projectId: uuid });
const fileParam = z.object({ projectId: uuid, fileId: uuid });

/**
 * A family's files (CP-38, D-339), behind the same switch as the team's. Not permission-keyed, like the rest of the
 * portal: the service answers for the caller's own wedding and 404s everyone else.
 */
@Controller("projects/weddings/:projectId/files")
@UseGuards(WeddingsFeatureGuard)
@RateLimit(CLIENT_READS)
@CallerChecked(
  "requireOwn finds the wedding among the caller's own, before anything of it is read",
  FAMILY,
)
export class FamilyFilesController {
  constructor(private readonly files: FamilyFiles) {}

  @Get()
  list(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<FamilyFileList> {
    return this.files.list(principal, projectId);
  }

  @Post()
  @HttpCode(201)
  @UploadRoute()
  @SelfAudited()
  add(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @ZodQuery(familyFileUploadQuery) query: FamilyFileUploadQuery,
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
  ): Promise<FamilyFileList> {
    return this.files.add(principal, projectId, query, () =>
      readBoundedBody(req, octetStreamBody(documentTypeMaxBytes(query.type))),
    );
  }

  /** A POST, because each link is a recorded access of its own. */
  @Post(":fileId/link")
  @HttpCode(201)
  @SelfAudited()
  link(
    @ZodParams(fileParam) at: z.infer<typeof fileParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<DocumentLinkView> {
    return this.files.link(principal, at);
  }
}
