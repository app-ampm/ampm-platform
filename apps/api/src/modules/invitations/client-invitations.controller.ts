import { Controller, Get, UseGuards } from "@nestjs/common";
import { uuid, type ClientInvitationDetail, type ClientInvitationList } from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS } from "../../common/rate-limit/route-limits.js";
import { ZodParams } from "../../common/zod.js";
import { CallerChecked, CurrentPrincipal, FAMILY } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { ClientInvitations } from "./client-invitations.service.js";

const projectParam = z.object({ projectId: uuid });
const invitationParam = projectParam.extend({ invitationId: uuid });

/**
 * The family's invitations (CP-30), behind the `weddings` switch. Not permission-keyed, like the rest of the portal:
 * the service answers for the caller's own wedding and 404s everyone else. Their yes or no is given to the approval
 * that comes with the invitation, and sends nothing (AC-09.7).
 */
@Controller("projects/weddings/:projectId/invitations")
@UseGuards(WeddingsFeatureGuard)
@RateLimit(CLIENT_READS)
@CallerChecked(
  "requireOwn finds the wedding among the caller's own, before anything of it is read",
  FAMILY,
)
export class ClientInvitationsController {
  constructor(private readonly invitations: ClientInvitations) {}

  @Get()
  list(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientInvitationList> {
    return this.invitations.list(principal, projectId);
  }

  @Get(":invitationId")
  get(
    @ZodParams(invitationParam) at: z.infer<typeof invitationParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientInvitationDetail> {
    return this.invitations.get(principal, at);
  }
}
