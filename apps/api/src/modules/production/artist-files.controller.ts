import { Controller, Delete, HttpCode, Post, Req, UseGuards } from "@nestjs/common";
import {
  artistFileUploadQuery,
  MAX_DOCUMENT_UPLOAD_BYTES,
  uuid,
  type ArtistFileUploadQuery,
  type DocumentLinkView,
  type WeddingProduction,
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
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { ArtistFiles } from "./artist-files.service.js";
import type { ArtistAt } from "./artists.service.js";
import { ARTISTS } from "./production-keys.js";
import { Production } from "./production.service.js";

const artistParam = z.object({ projectId: uuid, artistId: uuid });
const fileParam = z.object({ projectId: uuid, artistId: uuid, documentId: uuid });
type FileParam = z.infer<typeof fileParam>;

const HERE = { projectParam: "projectId" } as const;

/** The papers kept with an act (TW-64): its rider and what else it sends, for the wedding's team alone. */
@Controller("projects-admin/weddings/:projectId/production/artists/:artistId/files")
@UseGuards(WeddingDayGuard)
export class ArtistFilesController {
  constructor(
    private readonly files: ArtistFiles,
    private readonly production: Production,
  ) {}

  // The raw bytes are the body, read here, after the guards and in an upload slot (D-187).
  @Post()
  @RequirePermission(`${ARTISTS}.update`, HERE)
  @UploadRoute()
  @SelfAudited()
  async add(
    @ZodParams(artistParam) at: ArtistAt,
    @ZodQuery(artistFileUploadQuery) file: ArtistFileUploadQuery,
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProduction> {
    await this.files.assertTakesFile(principal, access, at);
    const bytes = await readBoundedBody(req, octetStreamBody(MAX_DOCUMENT_UPLOAD_BYTES));
    await this.files.add(principal, at, file, bytes);
    return this.production.read(principal, at.projectId);
  }

  @Post(":documentId/link")
  @HttpCode(201)
  @RequirePermission(`${ARTISTS}.read`, HERE)
  @SelfAudited()
  link(
    @ZodParams(fileParam) { documentId, ...at }: FileParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DocumentLinkView> {
    return this.files.link(principal, access, at, documentId);
  }

  @Delete(":documentId")
  @RequirePermission(`${ARTISTS}.update`, HERE)
  @SelfAudited()
  async remove(
    @ZodParams(fileParam) { documentId, ...at }: FileParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProduction> {
    await this.files.remove(principal, access, at, documentId);
    return this.production.read(principal, at.projectId);
  }
}
