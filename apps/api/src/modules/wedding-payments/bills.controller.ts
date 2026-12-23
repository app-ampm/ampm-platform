import { Controller, Delete, Get, HttpCode, Patch, Post, Req, UseGuards } from "@nestjs/common";
import {
  MAX_DOCUMENT_UPLOAD_BYTES,
  paymentEntryRequest,
  paymentReason,
  uuid,
  weddingBillRequest,
  weddingBillUpdateRequest,
  type DocumentLinkView,
  type PaymentEntryRequest,
  type PaymentReason,
  type WeddingBillList,
  type WeddingBillRequest,
  type WeddingBillUpdateRequest,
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
import { BillFiles } from "./bill-files.service.js";
import { BillPayments } from "./bill-payments.service.js";
import { BillsService } from "./bills.service.js";

const projectParam = z.object({ projectId: uuid });
const billParam = z.object({ projectId: uuid, invoiceId: uuid });
const paymentParam = billParam.extend({ paymentId: uuid });

type ProjectParam = z.infer<typeof projectParam>;
type BillParam = z.infer<typeof billParam>;
type PaymentParam = z.infer<typeof paymentParam>;

const KEY = "budget.invoices_received_vendors_hotels";
const PROJECT = { projectParam: "projectId" } as const;
/** The hotel and vendor teams pass with their own side, which `billReach` narrows to. */
const SIDED = { ...PROJECT, sided: true } as const;

/**
 * What hotels and vendors ask AMPM to pay for a wedding, and what AMPM paid them (TW-81, D-325, permission-matrix
 * §5.7). RESTRICTED-FINANCE, and on a path of its own: a client never reaches it (AC-36.6). Every change answers
 * with the bills the person reads, as it leaves them. Behind the `weddings` switch.
 */
@Controller("projects-admin/weddings/:projectId/bills")
@UseGuards(WeddingsFeatureGuard)
export class BillsController {
  constructor(
    private readonly bills: BillsService,
    private readonly payments: BillPayments,
    private readonly files: BillFiles,
  ) {}

  @Get()
  @RequirePermission(`${KEY}.read`, SIDED)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingBillList> {
    return this.bills.list(principal, access, projectId);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${KEY}.create`, SIDED)
  @SelfAudited()
  create(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(weddingBillRequest) body: WeddingBillRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingBillList> {
    return this.bills.create(principal, access, projectId, body);
  }

  @Patch(":invoiceId")
  @RequirePermission(`${KEY}.update`, PROJECT)
  @SelfAudited()
  update(
    @ZodParams(billParam) at: BillParam,
    @ZodBody(weddingBillUpdateRequest) body: WeddingBillUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingBillList> {
    return this.bills.update(principal, access, at, body);
  }

  @Post(":invoiceId/cancel")
  @HttpCode(200)
  @RequirePermission(`${KEY}.update`, PROJECT)
  @SelfAudited()
  cancel(
    @ZodParams(billParam) at: BillParam,
    @ZodBody(paymentReason) { reason }: PaymentReason,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingBillList> {
    return this.bills.cancel(principal, access, at, reason);
  }

  // The file is the raw body, read here, after the guards and in an upload slot (D-187).
  @Post(":invoiceId/file")
  @HttpCode(200)
  @RequirePermission(`${KEY}.create`, SIDED)
  @UploadRoute()
  @SelfAudited()
  async attach(
    @ZodParams(billParam) at: BillParam,
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingBillList> {
    const bytes = await readBoundedBody(req, octetStreamBody(MAX_DOCUMENT_UPLOAD_BYTES));
    await this.files.attach(principal, access, at, bytes);
    return this.bills.list(principal, access, at.projectId);
  }

  /** A POST, because each link is a recorded access of its own. */
  @Post(":invoiceId/file/link")
  @HttpCode(201)
  @RequirePermission(`${KEY}.read`, SIDED)
  @SelfAudited()
  link(
    @ZodParams(billParam) at: BillParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DocumentLinkView> {
    return this.files.link(principal, access, at);
  }

  /** Money AMPM paid on it. */
  @Post(":invoiceId/payments")
  @HttpCode(201)
  @RequirePermission("crm.payments_outbound.create", PROJECT)
  @SelfAudited()
  pay(
    @ZodParams(billParam) at: BillParam,
    @ZodBody(paymentEntryRequest) body: PaymentEntryRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingBillList> {
    return this.payments.add(principal, access, at, body);
  }

  @Delete(":invoiceId/payments/:paymentId")
  @RequirePermission("crm.payments_outbound.delete", PROJECT)
  @SelfAudited()
  takeOff(
    @ZodParams(paymentParam) at: PaymentParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingBillList> {
    return this.payments.takeOff(principal, access, at);
  }
}
