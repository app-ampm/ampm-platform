import { Controller, Delete, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  clientRequestMessageListQuery,
  clientRequestNoteCreate,
  versionShareRequest,
  designVersionCreateRequest,
  designVersionUpdateRequest,
  uuid,
  type ClientRequestMessageListQuery,
  type ClientRequestNote,
  type ClientRequestNoteCreate,
  type ClientRequestNotePage,
  type DesignDetail,
  type VersionShareRequest,
  type DesignVersionCreateRequest,
  type DesignVersionUpdateRequest,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../common/request-context.js";
import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import {
  AuditExempt,
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { DESIGNS, NOTES } from "./design-keys.js";
import { DesignNotes } from "./design-notes.service.js";
import { DesignSharing } from "./design-sharing.service.js";
import { DesignVersions } from "./design-versions.service.js";

const designParam = z.object({ projectId: uuid, designId: uuid });
const versionParam = designParam.extend({ versionId: uuid });
type DesignParam = z.infer<typeof designParam>;
type VersionParam = z.infer<typeof versionParam>;

const HERE = { projectParam: "projectId" } as const;

/**
 * The versions of a design (TW-40, AC-09.1, D-336): made and changed by whoever works on the designs, shown to the
 * family and taken back by the same people, and talked about by all of the wedding's team in notes no client reads.
 */
@Controller("projects-admin/weddings/:projectId/designs/:designId/versions")
@UseGuards(WeddingsFeatureGuard)
export class DesignVersionsController {
  constructor(
    private readonly versions: DesignVersions,
    private readonly sharing: DesignSharing,
    private readonly notes: DesignNotes,
  ) {}

  @Post()
  @HttpCode(201)
  @RequirePermission(`${DESIGNS}.create`, HERE)
  @SelfAudited()
  create(
    @ZodParams(designParam) at: DesignParam,
    @ZodBody(designVersionCreateRequest) body: DesignVersionCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DesignDetail> {
    return this.versions.create(principal, access, at, body);
  }

  @Patch(":versionId")
  @RequirePermission(`${DESIGNS}.update`, HERE)
  @SelfAudited()
  update(
    @ZodParams(versionParam) at: VersionParam,
    @ZodBody(designVersionUpdateRequest) body: DesignVersionUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DesignDetail> {
    return this.versions.update(principal, access, at, body);
  }

  @Delete(":versionId")
  @RequirePermission(`${DESIGNS}.delete`, HERE)
  @SelfAudited()
  remove(
    @ZodParams(versionParam) at: VersionParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DesignDetail> {
    return this.versions.remove(principal, access, at);
  }

  @Post(":versionId/share")
  @HttpCode(200)
  @RequirePermission(`${DESIGNS}.share`, HERE)
  @SelfAudited()
  share(
    @ZodParams(versionParam) at: VersionParam,
    @ZodBody(versionShareRequest) body: VersionShareRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DesignDetail> {
    return this.sharing.share(principal, access, at, body);
  }

  @Post(":versionId/withdraw")
  @HttpCode(200)
  @RequirePermission(`${DESIGNS}.share`, HERE)
  @SelfAudited()
  withdraw(
    @ZodParams(versionParam) at: VersionParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DesignDetail> {
    return this.sharing.withdraw(principal, access, at);
  }

  @Get(":versionId/notes")
  @RequirePermission(`${NOTES}.read`, HERE)
  listNotes(
    @ZodParams(versionParam) at: VersionParam,
    @ZodQuery(clientRequestMessageListQuery) query: ClientRequestMessageListQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ClientRequestNotePage> {
    return this.notes.list(principal, access, at, query);
  }

  @Post(":versionId/notes")
  @HttpCode(201)
  @RequirePermission(`${NOTES}.create`, HERE)
  @AuditExempt("a note is its own append-only record: who wrote it, when, and what it says")
  addNote(
    @ZodParams(versionParam) at: VersionParam,
    @ZodBody(clientRequestNoteCreate) { body }: ClientRequestNoteCreate,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ClientRequestNote> {
    return this.notes.add(principal, access, at, body);
  }
}
