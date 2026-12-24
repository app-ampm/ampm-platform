import { Injectable } from "@nestjs/common";
import { errors, type DocumentLinkView } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import type { InvoiceDirection } from "../../generated/prisma/client.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import type { DocumentOwner } from "../documents/documents.repository.js";
import { DocumentsService } from "../documents/documents.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { InvoicesRepository, type InvoiceRow } from "./invoices.repository.js";
import type { InvoiceAt } from "./issued-invoices.service.js";
import { PaymentWrites, type HeldPayments } from "./payment-writes.service.js";

/** A PDF for one of the invoices a route is about. */
interface AttachedInvoice {
  readonly among: readonly InvoiceDirection[];
  readonly bytes: Buffer;
  /** Whoever writes one down gives it its first copy; only who may change it gives it the next. */
  readonly mayReplace: boolean;
}

const ownerOf = ({ id }: Pick<InvoiceRow, "id">): DocumentOwner => ({
  ownerType: "invoice",
  ownerId: id,
});

function assertStands({ status }: InvoiceRow): void {
  if (status === "cancelled") throw errors.conflict("This invoice was cancelled");
}

/**
 * The PDF of an invoice (D-325), AMPM's own or a supplier's: each copy the next version of the last, opened through
 * a 15-minute link. One AMPM received is filed under its wedding alone and never under the client's account. The
 * caller names the directions its route is about, and has decided who may reach them.
 */
@Injectable()
export class InvoiceFiles {
  constructor(
    private readonly writes: PaymentWrites,
    private readonly invoices: InvoicesRepository,
    private readonly records: WeddingRecords,
    private readonly documents: DocumentsService,
  ) {}

  async attach(
    principal: Principal,
    access: Access,
    { projectId, invoiceId }: InvoiceAt,
    { among, bytes, mayReplace }: AttachedInvoice,
  ): Promise<void> {
    const wedding = await this.records.require(principal, access, projectId);
    const invoice = await this.require(projectId, invoiceId, among);
    assertStands(invoice);
    if (invoice.documentId !== null && !mayReplace) {
      throw errors.forbidden("It has its PDF. Finance attaches another");
    }
    const actorId = staffId(principal);
    await this.documents.store(
      {
        owner: ownerOf(invoice),
        accountId: invoice.direction === "issued_to_client" ? wedding.accountId : null,
        projectId,
        documentType: "invoice",
        title: `Invoice ${invoice.invoiceNumber}`,
        bytes,
        previousVersionId: invoice.documentId,
      },
      actorId,
      ({ id }, tx) => this.pointAt({ wedding, tx }, invoice, id, actorId),
    );
  }

  /** A link for one of the team. */
  async link(
    principal: Principal,
    access: Access,
    { projectId, invoiceId }: InvoiceAt,
    among: readonly InvoiceDirection[],
  ): Promise<DocumentLinkView> {
    await this.records.require(principal, access, projectId);
    const invoice = await this.require(projectId, invoiceId, among);
    return this.mint(invoice, staffId(principal));
  }

  /** A link to an invoice the caller has shown this person may open. */
  mint(
    invoice: Pick<InvoiceRow, "id" | "documentId">,
    readerId: string,
  ): Promise<DocumentLinkView> {
    if (invoice.documentId === null) throw errors.notFound("This invoice has no PDF yet");
    return this.documents.mintLink(invoice.documentId, ownerOf(invoice), readerId);
  }

  private async require(
    projectId: string,
    id: string,
    among: readonly InvoiceDirection[],
    tx?: HeldPayments["tx"],
  ): Promise<InvoiceRow> {
    const row = await this.invoices.find(projectId, id, among, tx);
    if (!row) throw errors.notFound();
    return row;
  }

  /** Inside the document's own change: the invoice moves to it, if nobody attached another meanwhile. */
  private async pointAt(
    held: HeldPayments,
    invoice: InvoiceRow,
    documentId: string,
    actorId: string,
  ): Promise<void> {
    await this.records.lock(held.wedding.id, held.tx);
    const now = await this.require(held.wedding.id, invoice.id, [invoice.direction], held.tx);
    assertStands(now);
    if (now.documentId !== invoice.documentId) {
      throw errors.conflict("Somebody attached another PDF a moment ago. Look again");
    }
    await this.invoices.update(invoice.id, { documentId }, actorId, held.tx);
    await this.writes.record(held, "invoice", {
      action: "update",
      entityId: invoice.id,
      before: { documentId: invoice.documentId },
      after: { documentId },
    });
  }
}
