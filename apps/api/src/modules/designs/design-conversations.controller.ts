import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  designCommentCreate,
  designCommentListQuery,
  uuid,
  type DesignComment,
  type DesignCommentCreate,
  type DesignCommentListQuery,
  type DesignCommentPage,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../common/request-context.js";
import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import {
  AuditExempt,
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { DesignConversations } from "./design-conversations.service.js";
import { DESIGNS } from "./design-keys.js";

const versionParam = z.object({ projectId: uuid, designId: uuid, versionId: uuid });
type VersionParam = z.infer<typeof versionParam>;

const HERE = { projectParam: "projectId" } as const;

/**
 * The team's side of what is said with a family about a design (TW-40, AC-09.5, D-337), behind the `weddings` switch.
 * The guard admits whoever reads the wedding's designs; the service then asks for the row of client-visible replies,
 * which the Creative Lead has for designs. What the team says among itself is under `notes`.
 */
@Controller("projects-admin/weddings/:projectId/designs/:designId/versions/:versionId/comments")
@UseGuards(WeddingsFeatureGuard)
export class DesignConversationsController {
  constructor(private readonly conversations: DesignConversations) {}

  @Get()
  @RequirePermission(`${DESIGNS}.read`, HERE)
  list(
    @ZodParams(versionParam) at: VersionParam,
    @ZodQuery(designCommentListQuery) query: DesignCommentListQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DesignCommentPage> {
    return this.conversations.listStaff(principal, access, at, query);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${DESIGNS}.read`, HERE)
  @AuditExempt("a comment is its own append-only record: who wrote it, when, and what it says")
  add(
    @ZodParams(versionParam) at: VersionParam,
    @ZodBody(designCommentCreate) body: DesignCommentCreate,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DesignComment> {
    return this.conversations.addStaff(principal, access, at, body);
  }
}
