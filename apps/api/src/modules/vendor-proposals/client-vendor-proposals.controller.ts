import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import { uuid, type ClientVendorProposalList, type DocumentLinkView } from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS } from "../../common/rate-limit/route-limits.js";
import { ZodParams } from "../../common/zod.js";
import { CallerChecked, CurrentPrincipal, FAMILY, SelfAudited } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { ClientVendorProposals } from "./client-vendor-proposals.service.js";

const projectParam = z.object({ projectId: uuid });
const proposalParam = z.object({ projectId: uuid, proposalId: uuid });

/**
 * The prices of a family's vendors (CP-27), behind the `weddings` switch. Not permission-keyed, like the rest of the
 * portal: the service answers for the caller's own wedding and 404s everyone else.
 */
@Controller("projects/weddings/:projectId/vendor-proposals")
@UseGuards(WeddingsFeatureGuard)
@RateLimit(CLIENT_READS)
@CallerChecked(
  "requireOwn finds the wedding among the caller's own, before anything of it is read",
  FAMILY,
)
export class ClientVendorProposalsController {
  constructor(private readonly proposals: ClientVendorProposals) {}

  @Get()
  list(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientVendorProposalList> {
    return this.proposals.list(principal, projectId);
  }

  /** A POST, because each link is a recorded access of its own. */
  @Post(":proposalId/file/link")
  @HttpCode(201)
  @SelfAudited()
  link(
    @ZodParams(proposalParam) at: z.infer<typeof proposalParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<DocumentLinkView> {
    return this.proposals.link(principal, at);
  }
}
