import { Controller, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  programmeFileRequest,
  uuid,
  type DocumentLinkView,
  type ProgrammeFileRequest,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_WRITES } from "../../../common/rate-limit/route-limits.js";
import { ZodBody, ZodParams } from "../../../common/zod.js";
import {
  CallerChecked,
  CurrentPrincipal,
  FAMILY,
  SelfAudited,
} from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../../policy/weddings-feature.guard.js";
import { ProgrammeFiles } from "./programme-files.service.js";

const projectParam = z.object({ projectId: uuid });

/**
 * A family's programme as a PDF or for a calendar (CP-23, CP-38, D-339), behind the same switch as the rest. Not
 * permission-keyed: the service answers for the caller's own wedding and 404s everyone else.
 */
@Controller("projects/weddings/:projectId/programme")
@UseGuards(WeddingsFeatureGuard)
@RateLimit(CLIENT_WRITES)
@CallerChecked(
  "requireOwn finds the wedding among the caller's own, before anything of it is read",
  FAMILY,
)
export class ProgrammeFilesController {
  constructor(private readonly files: ProgrammeFiles) {}

  /** A POST, because each link is a recorded access of its own, and a file may be made for it. */
  @Post("link")
  @HttpCode(201)
  @SelfAudited()
  link(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @ZodBody(programmeFileRequest) request: ProgrammeFileRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<DocumentLinkView> {
    return this.files.link(principal, projectId, request);
  }
}
