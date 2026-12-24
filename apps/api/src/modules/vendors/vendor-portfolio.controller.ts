import { Controller, Delete, Get, HttpCode, Patch, Post, Req, UseGuards } from "@nestjs/common";
import {
  MAX_MEDIA_UPLOAD_BYTES,
  uuid,
  vendorMediaCreateRequest,
  vendorMediaQuery,
  vendorMediaUpdateRequest,
  type MediaRemovedResponse,
  type VendorClientView,
  type VendorMediaCreateRequest,
  type VendorMediaItem,
  type VendorMediaPage,
  type VendorMediaQuery,
  type VendorMediaUpdateRequest,
} from "@ampm/core";
import type { Request } from "express";
import { z } from "zod";

import { octetStreamBody, readBoundedBody } from "../../common/bounded-body.js";
import { UploadRoute } from "../../common/upload-slot/upload-route.decorator.js";
import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import {
  Audited,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { VENDOR_PROFILES } from "./vendor-audience.js";
import { VendorPortfolio } from "./vendor-portfolio.service.js";

const vendorParam = z.object({ vendorId: uuid });
type VendorParam = z.infer<typeof vendorParam>;
const pictureParam = z.object({ vendorId: uuid, mediaId: uuid });
type PictureParam = z.infer<typeof pictureParam>;

const KEY = "documents.media_assets";
/** Every picture here is a vendor's, so the Vendor Coordinator's "CRUD vendors" reaches them all. */
const VENDORS = { subject: "vendor" } as const;

/**
 * Pictures and film of a vendor's work (TW-61, permission-matrix §5.14 "Media assets", D-329): the Vendor
 * Coordinator and the Super Admin keep them, and Project Managers look. Whoever reads the vendors may see one as a
 * family does. Behind the `weddings` switch.
 */
@Controller("vendors-admin/vendors/:vendorId")
@UseGuards(WeddingsFeatureGuard)
export class VendorPortfolioController {
  constructor(private readonly portfolio: VendorPortfolio) {}

  @Get("client-view")
  @RequirePermission(`${VENDOR_PROFILES}.read`)
  clientView(@ZodParams(vendorParam) { vendorId }: VendorParam): Promise<VendorClientView> {
    return this.portfolio.clientView(vendorId);
  }

  @Get("portfolio")
  @RequirePermission(`${KEY}.read`, VENDORS)
  list(
    @ZodParams(vendorParam) { vendorId }: VendorParam,
    @ZodQuery(vendorMediaQuery) query: VendorMediaQuery,
  ): Promise<VendorMediaPage> {
    return this.portfolio.list(vendorId, query);
  }

  @Post("portfolio")
  @HttpCode(201)
  @RequirePermission(`${KEY}.create`, VENDORS)
  @Audited({ entityType: "media_asset" })
  add(
    @ZodParams(vendorParam) { vendorId }: VendorParam,
    @ZodBody(vendorMediaCreateRequest) body: VendorMediaCreateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorMediaItem> {
    return this.portfolio.add(principal, vendorId, body);
  }

  /** The file's bytes, read after the guards and in an upload slot; what it is comes from them (D-187). */
  @Post("portfolio/:mediaId/upload")
  @HttpCode(200)
  @RequirePermission(`${KEY}.update`, VENDORS)
  @UploadRoute()
  @SelfAudited()
  async upload(
    @ZodParams(pictureParam) { vendorId, mediaId }: PictureParam,
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorMediaItem> {
    const bytes = await readBoundedBody(req, octetStreamBody(MAX_MEDIA_UPLOAD_BYTES));
    return this.portfolio.upload(principal, vendorId, mediaId, bytes);
  }

  @Patch("portfolio/:mediaId")
  @RequirePermission(`${KEY}.update`, VENDORS)
  @SelfAudited()
  update(
    @ZodParams(pictureParam) { vendorId, mediaId }: PictureParam,
    @ZodBody(vendorMediaUpdateRequest) body: VendorMediaUpdateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorMediaItem> {
    return this.portfolio.update(principal, vendorId, mediaId, body);
  }

  @Delete("portfolio/:mediaId")
  @RequirePermission(`${KEY}.delete`, VENDORS)
  @SelfAudited()
  remove(
    @ZodParams(pictureParam) { vendorId, mediaId }: PictureParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<MediaRemovedResponse> {
    return this.portfolio.remove(principal, vendorId, mediaId);
  }
}
