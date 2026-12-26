import { Controller, Get, Put, UseGuards } from "@nestjs/common";
import {
  galleryRequest,
  uuid,
  type GalleryRequest,
  type WeddingFeedback,
  type WeddingGallery,
} from "@ampm/core";
import { CLOSING_ITEMS } from "@ampm/policy";
import { z } from "zod";

import type { Access } from "../../common/request-context.js";
import { ZodBody, ZodParams } from "../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { FEEDBACK_READ } from "./afterwards-keys.js";
import { WeddingAfterwards } from "./wedding-afterwards.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
const HERE = { projectParam: "projectId" } as const;

/**
 * What a family has once its wedding is over, as the team sees to it (D-428), behind the `wedding_day` switch. The link to
 * the photos is part of the closing list's own item for them, so it is the Project Manager's and the Super Admin's.
 */
@Controller("projects-admin/weddings/:projectId")
@UseGuards(WeddingDayGuard)
export class AfterwardsController {
  constructor(private readonly afterwards: WeddingAfterwards) {}

  @Get("gallery")
  @RequirePermission(`${CLOSING_ITEMS}.read`, HERE)
  gallery(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingGallery> {
    return this.afterwards.gallery(principal, access, projectId);
  }

  @Put("gallery")
  @RequirePermission(`${CLOSING_ITEMS}.update`, HERE)
  @SelfAudited()
  setGallery(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(galleryRequest) body: GalleryRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingGallery> {
    return this.afterwards.setGallery(principal, access, projectId, body);
  }

  @Get("feedback")
  @RequirePermission(FEEDBACK_READ, HERE)
  feedback(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingFeedback> {
    return this.afterwards.feedback(principal, access, projectId);
  }
}
