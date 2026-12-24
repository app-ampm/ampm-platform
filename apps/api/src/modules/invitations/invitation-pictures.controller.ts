import { Controller, Delete, HttpCode, Patch, Post, Req, UseGuards } from "@nestjs/common";
import {
  teamPictureCreateRequest,
  teamPictureUpdateRequest,
  MAX_MEDIA_UPLOAD_BYTES,
  uuid,
  type TeamPicture,
  type TeamPictureCreateRequest,
  type TeamPictureUpdateRequest,
  type RecordRemoved,
} from "@ampm/core";
import type { Request } from "express";
import { z } from "zod";

import { octetStreamBody, readBoundedBody } from "../../common/bounded-body.js";
import type { Access } from "../../common/request-context.js";
import { UploadRoute } from "../../common/upload-slot/upload-route.decorator.js";
import { ZodBody, ZodParams } from "../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { PICTURES } from "./invitation-keys.js";
import { InvitationPictures } from "./invitation-pictures.service.js";

const versionParam = z.object({ projectId: uuid, invitationId: uuid, versionId: uuid });
const pictureParam = versionParam.extend({ mediaId: uuid });
type VersionParam = z.infer<typeof versionParam>;
type PictureParam = z.infer<typeof pictureParam>;

/** Every picture here is an invitation's on this wedding, so the cells that say "invitations" reach them (§5.14). */
const INVITATIONS_HERE = { projectParam: "projectId", subject: "invitation" } as const;

/**
 * The pictures of an invitation's version (AC-09.7, permission-matrix §5.14 "Media assets", D-338). Everybody who reads
 * the invitation reads them with it; these routes are for whoever works on its pictures.
 */
@Controller(
  "projects-admin/weddings/:projectId/invitations/:invitationId/versions/:versionId/pictures",
)
@UseGuards(WeddingsFeatureGuard)
export class InvitationPicturesController {
  constructor(private readonly pictures: InvitationPictures) {}

  @Post()
  @HttpCode(201)
  @RequirePermission(`${PICTURES}.create`, INVITATIONS_HERE)
  @SelfAudited()
  add(
    @ZodParams(versionParam) at: VersionParam,
    @ZodBody(teamPictureCreateRequest) body: TeamPictureCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<TeamPicture> {
    return this.pictures.add(principal, access, at, body);
  }

  /** The file's bytes, read after the guards and in an upload slot; what it is comes from them (D-187). */
  @Post(":mediaId/upload")
  @HttpCode(200)
  @RequirePermission(`${PICTURES}.update`, INVITATIONS_HERE)
  @UploadRoute()
  @SelfAudited()
  async upload(
    @ZodParams(pictureParam) at: PictureParam,
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<TeamPicture> {
    const bytes = await readBoundedBody(req, octetStreamBody(MAX_MEDIA_UPLOAD_BYTES));
    return this.pictures.upload(principal, access, at, bytes);
  }

  @Patch(":mediaId")
  @RequirePermission(`${PICTURES}.update`, INVITATIONS_HERE)
  @SelfAudited()
  update(
    @ZodParams(pictureParam) at: PictureParam,
    @ZodBody(teamPictureUpdateRequest) body: TeamPictureUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<TeamPicture> {
    return this.pictures.update(principal, access, at, body);
  }

  @Delete(":mediaId")
  @RequirePermission(`${PICTURES}.delete`, INVITATIONS_HERE)
  @SelfAudited()
  remove(
    @ZodParams(pictureParam) at: PictureParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<RecordRemoved> {
    return this.pictures.remove(principal, access, at);
  }
}
