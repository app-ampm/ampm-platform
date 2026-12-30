import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  designCommentCreate,
  designCommentListQuery,
  uuid,
  type ClientDesignDetail,
  type ClientDesignList,
  type DesignComment,
  type DesignCommentCreate,
  type DesignCommentListQuery,
  type DesignCommentPage,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS, CLIENT_WRITES } from "../../common/rate-limit/route-limits.js";
import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import { AuditExempt, CallerChecked, CurrentPrincipal, FAMILY } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { ClientDesigns } from "./client-designs.service.js";
import { DesignConversations } from "./design-conversations.service.js";

const projectParam = z.object({ projectId: uuid });
const designParam = projectParam.extend({ designId: uuid });
const versionParam = designParam.extend({ versionId: uuid });

/**
 * The family's designs (CP-28), and what it says with AMPM about each version (CP-29, AC-09.5), behind the `weddings`
 * switch. Not permission-keyed, like the rest of the portal: the services answer for the caller's own wedding and 404
 * everyone else. Their yes or no is given to the approval that comes with the design.
 */
@Controller("projects/weddings/:projectId/designs")
@UseGuards(WeddingsFeatureGuard)
@RateLimit(CLIENT_READS)
@CallerChecked(
  "requireOwn finds the wedding among the caller's own, before anything of it is read",
  FAMILY,
)
export class ClientDesignsController {
  constructor(
    private readonly designs: ClientDesigns,
    private readonly conversations: DesignConversations,
  ) {}

  @Get()
  list(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientDesignList> {
    return this.designs.list(principal, projectId);
  }

  @Get(":designId")
  get(
    @ZodParams(designParam) at: z.infer<typeof designParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientDesignDetail> {
    return this.designs.get(principal, at);
  }

  @Get(":designId/versions/:versionId/comments")
  comments(
    @ZodParams(versionParam) at: z.infer<typeof versionParam>,
    @ZodQuery(designCommentListQuery) query: DesignCommentListQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<DesignCommentPage> {
    return this.conversations.listOwn(principal, at, query);
  }

  @Post(":designId/versions/:versionId/comments")
  @HttpCode(201)
  @RateLimit(CLIENT_WRITES)
  @AuditExempt("a comment is its own append-only record: who wrote it, when, and what it says")
  comment(
    @ZodParams(versionParam) at: z.infer<typeof versionParam>,
    @ZodBody(designCommentCreate) body: DesignCommentCreate,
    @CurrentPrincipal() principal: Principal,
  ): Promise<DesignComment> {
    return this.conversations.addOwn(principal, at, body);
  }
}
