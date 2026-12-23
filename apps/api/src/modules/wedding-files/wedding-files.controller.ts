import { Controller, Delete, Get, HttpCode, Post, Req, UseGuards } from "@nestjs/common";
import {
  documentTypeMaxBytes,
  uuid,
  weddingFileUploadQuery,
  type DocumentLinkView,
  type WeddingFileList,
  type WeddingFileUploadQuery,
} from "@ampm/core";
import type { Request } from "express";
import { z } from "zod";

import { octetStreamBody, readBoundedBody } from "../../common/bounded-body.js";
import type { Access } from "../../common/request-context.js";
import { UploadRoute } from "../../common/upload-slot/upload-route.decorator.js";
import { ZodParams, ZodQuery } from "../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { WeddingFileWrites } from "./wedding-file-writes.service.js";
import { WeddingFiles } from "./wedding-files.service.js";

const projectParam = z.object({ projectId: uuid });
const fileParam = z.object({ projectId: uuid, fileId: uuid });

type FileParam = z.infer<typeof fileParam>;

const FILES = "documents.documents_on_records_role";
const HERE = { projectParam: "projectId" } as const;

/**
 * Every file of a wedding, for its team (TW-44, D-339, permission-matrix §5.14). The guard asks whether this person
 * works with the wedding's files at all; the services ask, file by file, what its kind or its record says. Who may
 * show one to the family depends on what the file is, so that is asked there too. Behind the `weddings` switch.
 */
@Controller("projects-admin/weddings/:projectId/files")
@UseGuards(WeddingsFeatureGuard)
export class WeddingFilesController {
  constructor(
    private readonly files: WeddingFiles,
    private readonly writes: WeddingFileWrites,
  ) {}

  @Get()
  @RequirePermission(`${FILES}.read`, HERE)
  list(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingFileList> {
    return this.files.list(principal, access, projectId);
  }

  @Post()
  @RequirePermission(`${FILES}.create`, HERE)
  @HttpCode(201)
  @UploadRoute()
  @SelfAudited()
  add(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @ZodQuery(weddingFileUploadQuery) query: WeddingFileUploadQuery,
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingFileList> {
    return this.writes.add(principal, access, projectId, query, () =>
      readBoundedBody(req, octetStreamBody(documentTypeMaxBytes(query.type))),
    );
  }

  @Post(":fileId/share")
  @RequirePermission(`${FILES}.read`, HERE)
  @HttpCode(200)
  @SelfAudited()
  share(
    @ZodParams(fileParam) at: FileParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingFileList> {
    return this.writes.share(principal, access, at);
  }

  @Post(":fileId/take-back")
  @RequirePermission(`${FILES}.read`, HERE)
  @HttpCode(200)
  @SelfAudited()
  takeBack(
    @ZodParams(fileParam) at: FileParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingFileList> {
    return this.writes.takeBack(principal, access, at);
  }

  @Delete(":fileId")
  @RequirePermission(`${FILES}.delete`, HERE)
  @SelfAudited()
  remove(
    @ZodParams(fileParam) at: FileParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingFileList> {
    return this.writes.remove(principal, access, at);
  }

  /** A POST, because each link is a recorded access of its own. */
  @Post(":fileId/link")
  @RequirePermission(`${FILES}.read`, HERE)
  @HttpCode(201)
  @SelfAudited()
  link(
    @ZodParams(fileParam) at: FileParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DocumentLinkView> {
    return this.files.link(principal, access, at);
  }
}
