import { Controller, Delete, Post, Req, UseGuards } from "@nestjs/common";
import {
  INCIDENT_PHOTO_MAX_BYTES,
  incidentPhotoSent,
  uuid,
  type IncidentPhotoSent,
  type WeddingIncidents,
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
import { INCIDENTS } from "./incident-keys.js";
import { IncidentPhotos } from "./incident-photos.service.js";

const photoParam = z.object({ projectId: uuid, incidentId: uuid, photoId: uuid });
type PhotoParam = z.infer<typeof photoParam>;

const HERE = { projectParam: "projectId" } as const;

/** The photos of an incident (TW-75, D-416): whoever may write about one may photograph it. */
@Controller("projects-admin/weddings/:projectId/incidents/:incidentId/photos/:photoId")
@UseGuards(WeddingDayGuard)
export class IncidentPhotosController {
  constructor(private readonly photos: IncidentPhotos) {}

  /** The photo's bytes, read after the guards and in an upload slot; what it is comes from them (D-187). */
  @Post()
  @RequirePermission(`${INCIDENTS}.create`, HERE)
  @UploadRoute()
  @SelfAudited()
  async add(
    @ZodParams(photoParam) at: PhotoParam,
    @ZodQuery(incidentPhotoSent) sent: IncidentPhotoSent,
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingIncidents> {
    const bytes = await readBoundedBody(req, octetStreamBody(INCIDENT_PHOTO_MAX_BYTES));
    return this.photos.add(principal, access, at, sent, bytes);
  }

  @Delete()
  @RequirePermission(`${INCIDENTS}.create`, HERE)
  @SelfAudited()
  remove(
    @ZodParams(photoParam) at: PhotoParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingIncidents> {
    return this.photos.remove(principal, access, at);
  }
}
