import { Controller, Delete, HttpCode, Patch, Post, Req, UseGuards } from "@nestjs/common";
import {
  designPictureCreateRequest,
  designPictureUpdateRequest,
  MAX_MEDIA_UPLOAD_BYTES,
  uuid,
  type DesignPicture,
  type DesignPictureCreateRequest,
  type DesignPictureUpdateRequest,
  type DesignRemoved,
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
import { PICTURES } from "./design-keys.js";
import { DesignPictures } from "./design-pictures.service.js";

const versionParam = z.object({ projectId: uuid, designId: uuid, versionId: uuid });
const pictureParam = versionParam.extend({ mediaId: uuid });
type VersionParam = z.infer<typeof versionParam>;
type PictureParam = z.infer<typeof pictureParam>;

/** Every picture here is a design's on this wedding, so the cells that say "designs" reach them (§5.14). */
const DESIGNS_HERE = { projectParam: "projectId", subject: "design" } as const;

/**
 * The pictures of a design's version (AC-09.1, permission-matrix §5.14 "Media assets", D-336). Everybody who reads
 * the design reads them with it; these routes are for whoever works on it.
 */
@Controller("projects-admin/weddings/:projectId/designs/:designId/versions/:versionId/pictures")
@UseGuards(WeddingsFeatureGuard)
export class DesignPicturesController {
  constructor(private readonly pictures: DesignPictures) {}

  @Post()
  @HttpCode(201)
  @RequirePermission(`${PICTURES}.create`, DESIGNS_HERE)
  @SelfAudited()
  add(
    @ZodParams(versionParam) at: VersionParam,
    @ZodBody(designPictureCreateRequest) body: DesignPictureCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DesignPicture> {
    return this.pictures.add(principal, access, at, body);
  }

  /** The file's bytes, read after the guards and in an upload slot; what it is comes from them (D-187). */
  @Post(":mediaId/upload")
  @HttpCode(200)
  @RequirePermission(`${PICTURES}.update`, DESIGNS_HERE)
  @UploadRoute()
  @SelfAudited()
  async upload(
    @ZodParams(pictureParam) at: PictureParam,
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DesignPicture> {
    const bytes = await readBoundedBody(req, octetStreamBody(MAX_MEDIA_UPLOAD_BYTES));
    return this.pictures.upload(principal, access, at, bytes);
  }

  @Patch(":mediaId")
  @RequirePermission(`${PICTURES}.update`, DESIGNS_HERE)
  @SelfAudited()
  update(
    @ZodParams(pictureParam) at: PictureParam,
    @ZodBody(designPictureUpdateRequest) body: DesignPictureUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DesignPicture> {
    return this.pictures.update(principal, access, at, body);
  }

  @Delete(":mediaId")
  @RequirePermission(`${PICTURES}.delete`, DESIGNS_HERE)
  @SelfAudited()
  remove(
    @ZodParams(pictureParam) at: PictureParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DesignRemoved> {
    return this.pictures.remove(principal, access, at);
  }
}
