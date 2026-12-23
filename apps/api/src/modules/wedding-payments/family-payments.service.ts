import { Injectable } from "@nestjs/common";
import {
  errors,
  type DocumentLinkView,
  type FamilyMilestonePage,
  type FamilyPayments,
} from "@ampm/core";

import type { Principal } from "../../policy/principal.types.js";
import { ClientWeddingsService } from "../projects/client-weddings.service.js";
import { isTheirs, toFamilyMilestones } from "./family-payments.view.js";
import { InvoiceFiles } from "./invoice-files.service.js";
import { InvoicesRepository } from "./invoices.repository.js";
import { MilestonesRepository } from "./milestones.repository.js";
import { PaymentReads } from "./payment-reads.service.js";

/**
 * A wedding's payments as its own family reads them (CP-25, D-325): what they pay AMPM, by when, the invoices AMPM
 * sent and what arrived. Anyone else gets the 404 of a page that is not there; what AMPM pays a hotel or a vendor
 * is not on this path at all (AC-36.6).
 */
@Injectable()
export class FamilyPaymentsService {
  constructor(
    private readonly weddings: ClientWeddingsService,
    private readonly reads: PaymentReads,
    private readonly milestones: MilestonesRepository,
    private readonly invoices: InvoicesRepository,
    private readonly files: InvoiceFiles,
  ) {}

  async list(principal: Principal, projectId: string): Promise<FamilyPayments> {
    const { code } = await this.weddings.requireOwn(principal, projectId);
    return {
      reference: code,
      milestones: toFamilyMilestones(await this.reads.rows(projectId)),
    };
  }

  /** One milestone, found by itself: a notice about it names no wedding. */
  async one(principal: Principal, milestoneId: string): Promise<FamilyMilestonePage> {
    const wedding = await this.weddingOf(principal, milestoneId);
    const milestones = toFamilyMilestones(await this.reads.rows(wedding.id));
    const milestone = milestones.find(({ id }) => id === milestoneId);
    if (!milestone) throw errors.notFound();
    const { id, name, code } = wedding;
    return { wedding: { id, name }, reference: code, milestone };
  }

  /** A link to the PDF of the invoice AMPM sent for a milestone. */
  async invoiceLink(principal: Principal, milestoneId: string): Promise<DocumentLinkView> {
    if (principal.type !== "client") throw errors.notFound();
    await this.weddingOf(principal, milestoneId);
    const invoice = await this.invoices.standingFor(milestoneId);
    if (!invoice || !isTheirs(invoice)) throw errors.notFound();
    return this.files.mint(invoice, principal.userId);
  }

  private async weddingOf(principal: Principal, milestoneId: string) {
    const projectId = await this.milestones.weddingOf(milestoneId);
    if (projectId === null) throw errors.notFound();
    return this.weddings.requireOwn(principal, projectId);
  }
}
