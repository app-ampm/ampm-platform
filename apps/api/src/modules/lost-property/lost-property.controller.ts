import { Controller, Delete, Get, Patch, Post, Put, Req, UseGuards } from "@nestjs/common";
import {
  LOST_ITEM_PHOTO_MAX_BYTES,
  lostItemAddRequest,
  lostItemMoveRequest,
  lostItemUpdateRequest,
  uuid,
  type LostItemAddRequest,
  type LostItemMoveRequest,
  type LostItemUpdateRequest,
  type WeddingLostProperty,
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
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { LostPropertyBoard } from "./lost-property-board.service.js";
import { LOST } from "./lost-property-keys.js";
import { LostPropertyPhotos } from "./lost-property-photos.service.js";
import { LostProperty } from "./lost-property.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
const itemParam = z.object({ projectId: uuid, itemId: uuid });
type ItemParam = z.infer<typeof itemParam>;
const photoParam = z.object({ projectId: uuid, itemId: uuid, photoId: uuid });
type PhotoParam = z.infer<typeof photoParam>;

const HERE = { projectParam: "projectId" } as const;

/** What was found at a wedding, and who took it back (TW-45, D-425), behind the `wedding_day` switch. */
@Controller("projects-admin/weddings/:projectId/lost-property")
@UseGuards(WeddingDayGuard)
export class LostPropertyController {
  constructor(
    private readonly board: LostPropertyBoard,
    private readonly items: LostProperty,
    private readonly photos: LostPropertyPhotos,
  ) {}

  @Get()
  @RequirePermission(`${LOST}.read`, HERE)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingLostProperty> {
    return this.board.list(principal, access, projectId);
  }

  @Post()
  @RequirePermission(`${LOST}.create`, HERE)
  @SelfAudited()
  add(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(lostItemAddRequest) body: LostItemAddRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingLostProperty> {
    return this.items.add(principal, access, projectId, body);
  }

  @Patch(":itemId")
  @RequirePermission(`${LOST}.update`, HERE)
  @SelfAudited()
  change(
    @ZodParams(itemParam) at: ItemParam,
    @ZodBody(lostItemUpdateRequest) body: LostItemUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingLostProperty> {
    return this.items.change(principal, access, at, body);
  }

  @Put(":itemId/status")
  @RequirePermission(`${LOST}.update`, HERE)
  @SelfAudited()
  move(
    @ZodParams(itemParam) at: ItemParam,
    @ZodBody(lostItemMoveRequest) body: LostItemMoveRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingLostProperty> {
    return this.items.move(principal, access, at, body);
  }

  /** The photo's bytes, read after the guards and in an upload slot; what it is comes from them (D-187). */
  @Post(":itemId/photos/:photoId")
  @RequirePermission(`${LOST}.update`, HERE)
  @UploadRoute()
  @SelfAudited()
  async addPhoto(
    @ZodParams(photoParam) at: PhotoParam,
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingLostProperty> {
    const bytes = await readBoundedBody(req, octetStreamBody(LOST_ITEM_PHOTO_MAX_BYTES));
    return this.photos.add(principal, access, at, bytes);
  }

  @Delete(":itemId/photos/:photoId")
  @RequirePermission(`${LOST}.update`, HERE)
  @SelfAudited()
  removePhoto(
    @ZodParams(photoParam) at: PhotoParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingLostProperty> {
    return this.photos.remove(principal, access, at);
  }
}
