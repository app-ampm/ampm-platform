import { Controller, HttpCode, Patch, Post, Req, UseGuards } from "@nestjs/common";
import {
  issuedInvoiceRequest,
  issuedInvoiceUpdateRequest,
  MAX_DOCUMENT_UPLOAD_BYTES,
  paymentReason,
  uuid,
  type DocumentLinkView,
  type IssuedInvoiceRequest,
  type IssuedInvoiceUpdateRequest,
  type PaymentReason,
  type WeddingPayments,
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
import { InvoiceFiles } from "./invoice-files.service.js";
import { IssuedInvoices } from "./issued-invoices.service.js";
import { PaymentReads } from "./payment-reads.service.js";

const milestoneParam = z.object({ projectId: uuid, milestoneId: uuid });
const invoiceParam = z.object({ projectId: uuid, invoiceId: uuid });

type MilestoneParam = z.infer<typeof milestoneParam>;
type InvoiceParam = z.infer<typeof invoiceParam>;

const KEY = "budget.invoices_issued_client";
const HERE = { projectParam: "projectId" } as const;
const AMONG = ["issued_to_client"] as const;

/**
 * AMPM's own invoices for a wedding (TW-81, D-325, permission-matrix §5.7): made in the accounts software, written
 * down here with their PDF, and sent to the family. Every change answers with the wedding's payments as it leaves
 * them. Behind the `weddings` switch.
 */
@Controller("projects-admin/weddings/:projectId/payments")
@UseGuards(WeddingsFeatureGuard)
export class IssuedInvoicesController {
  constructor(
    private readonly invoices: IssuedInvoices,
    private readonly files: InvoiceFiles,
    private readonly reads: PaymentReads,
  ) {}

  @Post("milestones/:milestoneId/invoices")
  @HttpCode(201)
  @RequirePermission(`${KEY}.create`, HERE)
  @SelfAudited()
  write(
    @ZodParams(milestoneParam) at: MilestoneParam,
    @ZodBody(issuedInvoiceRequest) body: IssuedInvoiceRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPayments> {
    return this.invoices.write(principal, access, at, body);
  }

  @Patch("invoices/:invoiceId")
  @RequirePermission(`${KEY}.update`, HERE)
  @SelfAudited()
  update(
    @ZodParams(invoiceParam) at: InvoiceParam,
    @ZodBody(issuedInvoiceUpdateRequest) body: IssuedInvoiceUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPayments> {
    return this.invoices.update(principal, access, at, body);
  }

  /** Sends it to the family, who hear of it at once. */
  @Post("invoices/:invoiceId/send")
  @HttpCode(200)
  @RequirePermission(`${KEY}.share`, HERE)
  @SelfAudited()
  send(
    @ZodParams(invoiceParam) at: InvoiceParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPayments> {
    return this.invoices.send(principal, access, at);
  }

  @Post("invoices/:invoiceId/cancel")
  @HttpCode(200)
  @RequirePermission(`${KEY}.update`, HERE)
  @SelfAudited()
  cancel(
    @ZodParams(invoiceParam) at: InvoiceParam,
    @ZodBody(paymentReason) { reason }: PaymentReason,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPayments> {
    return this.invoices.cancel(principal, access, at, reason);
  }

  // The file is the raw body, read here, after the guards and in an upload slot (D-187).
  @Post("invoices/:invoiceId/file")
  @HttpCode(200)
  @RequirePermission(`${KEY}.update`, HERE)
  @UploadRoute()
  @SelfAudited()
  async attach(
    @ZodParams(invoiceParam) at: InvoiceParam,
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPayments> {
    const bytes = await readBoundedBody(req, octetStreamBody(MAX_DOCUMENT_UPLOAD_BYTES));
    await this.files.attach(principal, access, at, { among: AMONG, bytes, mayReplace: true });
    return this.reads.read(principal, access, at.projectId);
  }

  /** A POST, because each link is a recorded access of its own. */
  @Post("invoices/:invoiceId/file/link")
  @HttpCode(201)
  @RequirePermission(`${KEY}.read`, HERE)
  @SelfAudited()
  link(
    @ZodParams(invoiceParam) at: InvoiceParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DocumentLinkView> {
    return this.files.link(principal, access, at, AMONG);
  }
}
