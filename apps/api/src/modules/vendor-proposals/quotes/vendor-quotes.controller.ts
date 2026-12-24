import { Controller, Delete, Get, HttpCode, Patch, Post, Req, UseGuards } from "@nestjs/common";
import {
  MAX_DOCUMENT_UPLOAD_BYTES,
  uuid,
  vendorQuoteCreateRequest,
  vendorQuoteUpdateRequest,
  type DocumentLinkView,
  type VendorQuote,
  type VendorQuoteCreateRequest,
  type VendorQuoteList,
  type VendorQuoteUpdateRequest,
} from "@ampm/core";
import type { Request } from "express";
import { z } from "zod";

import { octetStreamBody, readBoundedBody } from "../../../common/bounded-body.js";
import type { Access } from "../../../common/request-context.js";
import { UploadRoute } from "../../../common/upload-slot/upload-route.decorator.js";
import { ZodBody, ZodParams } from "../../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../../policy/weddings-feature.guard.js";
import { VENDOR_QUOTES } from "../vendor-proposal-keys.js";
import { VendorQuoteFiles } from "./vendor-quote-files.service.js";
import { VendorQuotes } from "./vendor-quotes.service.js";

const projectParam = z.object({ projectId: uuid });
const quoteParam = z.object({ projectId: uuid, quoteId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
type QuoteParam = z.infer<typeof quoteParam>;

const HERE = { projectParam: "projectId" } as const;

/**
 * What a wedding's vendors ask AMPM for their work (TW-62, permission-matrix §5.7, D-332). RESTRICTED-FINANCE: the
 * Vendor Coordinator and the Super Admin keep them, the wedding's Project Manager and Finance read them, and no
 * client route answers with one. Behind the `weddings` switch.
 */
@Controller("projects-admin/weddings/:projectId/vendor-quotes")
@UseGuards(WeddingsFeatureGuard)
export class VendorQuotesController {
  constructor(
    private readonly quotes: VendorQuotes,
    private readonly files: VendorQuoteFiles,
  ) {}

  @Get()
  @RequirePermission(`${VENDOR_QUOTES}.read`, HERE)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorQuoteList> {
    return this.quotes.list(principal, access, projectId);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${VENDOR_QUOTES}.create`, HERE)
  @SelfAudited()
  add(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(vendorQuoteCreateRequest) body: VendorQuoteCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorQuote> {
    return this.quotes.add(principal, access, projectId, body);
  }

  @Patch(":quoteId")
  @RequirePermission(`${VENDOR_QUOTES}.update`, HERE)
  @SelfAudited()
  update(
    @ZodParams(quoteParam) at: QuoteParam,
    @ZodBody(vendorQuoteUpdateRequest) body: VendorQuoteUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorQuote> {
    return this.quotes.update(principal, access, at, body);
  }

  @Delete(":quoteId")
  @RequirePermission(`${VENDOR_QUOTES}.delete`, HERE)
  @SelfAudited()
  remove(
    @ZodParams(quoteParam) at: QuoteParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorQuoteList> {
    return this.quotes.remove(principal, access, at);
  }

  // The file is the raw body, read here, after the guards and in an upload slot (D-187).
  @Post(":quoteId/file")
  @HttpCode(200)
  @RequirePermission(`${VENDOR_QUOTES}.update`, HERE)
  @UploadRoute()
  @SelfAudited()
  async attach(
    @ZodParams(quoteParam) at: QuoteParam,
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorQuote> {
    const bytes = await readBoundedBody(req, octetStreamBody(MAX_DOCUMENT_UPLOAD_BYTES));
    return this.files.attach(principal, access, at, bytes);
  }

  /** A POST, because each link is a recorded access of its own. */
  @Post(":quoteId/file/link")
  @HttpCode(201)
  @RequirePermission(`${VENDOR_QUOTES}.read`, HERE)
  @SelfAudited()
  link(
    @ZodParams(quoteParam) at: QuoteParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DocumentLinkView> {
    return this.files.link(principal, access, at);
  }
}
