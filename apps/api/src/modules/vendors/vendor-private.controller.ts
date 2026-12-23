import { Controller, Get, HttpCode, Post, Put, Req, UseGuards } from "@nestjs/common";
import {
  MAX_DOCUMENT_UPLOAD_BYTES,
  uuid,
  vendorContactRequest,
  vendorNotesRequest,
  type DocumentLinkView,
  type VendorBankDetails,
  type VendorContact,
  type VendorContactRequest,
  type VendorNotes,
  type VendorNotesRequest,
} from "@ampm/core";
import type { Request } from "express";
import { z } from "zod";

import { octetStreamBody, readBoundedBody } from "../../common/bounded-body.js";
import { UploadRoute } from "../../common/upload-slot/upload-route.decorator.js";
import { ZodBody, ZodParams } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { VENDOR_BANK_DETAILS, VENDOR_CONTACTS, VENDOR_NOTES } from "./vendor-audience.js";
import { VendorBankPapers } from "./vendor-bank-details.service.js";
import { VendorPrivate } from "./vendor-private.service.js";

const vendorParam = z.object({ vendorId: uuid });
type VendorParam = z.infer<typeof vendorParam>;

/**
 * The parts of a vendor few people read (AC-08.5, permission-matrix §5.8, D-328), each on a route of its own behind
 * its own permission: the contact and the rating and notes for the Vendor Coordinator and the Super Admin, and the
 * bank details for Finance, which the Super Admin reads. Nobody else of the team reads any of them here: a Project
 * Manager and Hospitality read what is theirs through a wedding of their own that has the vendor
 * (`VendorOptionsController`, D-330). Behind the `weddings` switch.
 */
@Controller("vendors-admin/vendors/:vendorId")
@UseGuards(WeddingsFeatureGuard)
export class VendorPrivateController {
  constructor(
    private readonly parts: VendorPrivate,
    private readonly bank: VendorBankPapers,
  ) {}

  @Get("contact")
  @RequirePermission(`${VENDOR_CONTACTS}.read`)
  contact(@ZodParams(vendorParam) { vendorId }: VendorParam): Promise<VendorContact> {
    return this.parts.contact(vendorId);
  }

  @Put("contact")
  @RequirePermission(`${VENDOR_CONTACTS}.update`)
  @SelfAudited()
  writeContact(
    @ZodParams(vendorParam) { vendorId }: VendorParam,
    @ZodBody(vendorContactRequest) body: VendorContactRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorContact> {
    return this.parts.writeContact(principal, vendorId, body);
  }

  @Get("notes")
  @RequirePermission(`${VENDOR_NOTES}.read`)
  notes(@ZodParams(vendorParam) { vendorId }: VendorParam): Promise<VendorNotes> {
    return this.parts.notes(vendorId);
  }

  @Put("notes")
  @RequirePermission(`${VENDOR_NOTES}.update`)
  @SelfAudited()
  writeNotes(
    @ZodParams(vendorParam) { vendorId }: VendorParam,
    @ZodBody(vendorNotesRequest) body: VendorNotesRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorNotes> {
    return this.parts.writeNotes(principal, vendorId, body);
  }

  @Get("bank-details")
  @RequirePermission(`${VENDOR_BANK_DETAILS}.read`)
  bankDetails(@ZodParams(vendorParam) { vendorId }: VendorParam): Promise<VendorBankDetails> {
    return this.bank.get(vendorId);
  }

  // The file is the raw body, read here, after the guards and in an upload slot (D-187).
  @Post("bank-details/file")
  @HttpCode(200)
  @RequirePermission(`${VENDOR_BANK_DETAILS}.update`)
  @UploadRoute()
  @SelfAudited()
  attachBankDetails(
    @ZodParams(vendorParam) { vendorId }: VendorParam,
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VendorBankDetails> {
    return this.bank.attach(principal, vendorId, () =>
      readBoundedBody(req, octetStreamBody(MAX_DOCUMENT_UPLOAD_BYTES)),
    );
  }

  /** A POST, because each link is a recorded access of its own. */
  @Post("bank-details/link")
  @HttpCode(201)
  @RequirePermission(`${VENDOR_BANK_DETAILS}.read`)
  @SelfAudited()
  linkBankDetails(
    @ZodParams(vendorParam) { vendorId }: VendorParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<DocumentLinkView> {
    return this.bank.link(principal, vendorId);
  }
}
