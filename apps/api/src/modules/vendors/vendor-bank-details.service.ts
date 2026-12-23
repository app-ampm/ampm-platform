import { Injectable } from "@nestjs/common";
import { errors, type DocumentLinkView, type VendorBankDetails } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService, type AuditInput } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { DocumentVersionsService } from "../documents/document-versions.service.js";
import type { DocumentOwner } from "../documents/documents.repository.js";
import { DocumentsService } from "../documents/documents.service.js";
import { VendorPrivateRepository } from "./vendor-private.repository.js";
import { VendorsRepository } from "./vendors.repository.js";

const ownerOf = (vendorId: string): DocumentOwner => ({
  ownerType: "vendor",
  ownerId: vendorId,
  documentTypes: ["bank_details"],
});

/**
 * Where AMPM pays a vendor (RESTRICTED-BANK, D-328): the paper that says so, attached by Finance, each the next
 * version of the last. AMPM never keeps an account number of its own. Opening it writes a `restricted_read` event,
 * and the link lasts 15 minutes.
 */
@Injectable()
export class VendorBankPapers {
  constructor(
    private readonly vendors: VendorsRepository,
    private readonly parts: VendorPrivateRepository,
    private readonly documents: DocumentsService,
    private readonly versions: DocumentVersionsService,
    private readonly audit: AuditService,
  ) {}

  /** Whether there is a paper, and since when. */
  async get(vendorId: string): Promise<VendorBankDetails> {
    const { bankDetailsDocumentId } = await this.require(vendorId);
    if (bankDetailsDocumentId === null) return { paper: null };
    const { latest } = await this.versions.requireLatest(bankDetailsDocumentId, ownerOf(vendorId));
    const { versionNumber, createdAt } = latest;
    return { paper: { versionNumber, addedAt: createdAt.toISOString() } };
  }

  /** `readFile` reads the upload, once there is a vendor to attach it to. */
  async attach(
    principal: Principal,
    vendorId: string,
    readFile: () => Promise<Buffer>,
  ): Promise<VendorBankDetails> {
    const { name, bankDetailsDocumentId } = await this.require(vendorId);
    const actorId = staffId(principal);
    await this.documents.store(
      {
        owner: ownerOf(vendorId),
        accountId: null,
        projectId: null,
        documentType: "bank_details",
        title: `Bank details: ${name}`.slice(0, 255),
        bytes: await readFile(),
        previousVersionId: bankDetailsDocumentId,
      },
      actorId,
      ({ id }, tx) => this.pointAt({ vendorId, tx }, bankDetailsDocumentId, id, actorId),
    );
    return this.get(vendorId);
  }

  async link(principal: Principal, vendorId: string): Promise<DocumentLinkView> {
    const { bankDetailsDocumentId } = await this.require(vendorId);
    if (bankDetailsDocumentId === null) throw errors.notFound("No bank details are attached yet");
    const after = { bankDetailsDocumentId };
    await this.record({ action: "restricted_read", entityId: vendorId, after });
    return this.documents.mintLink(bankDetailsDocumentId, ownerOf(vendorId), staffId(principal));
  }

  private async require(vendorId: string) {
    const vendor = await this.parts.bankPaper(vendorId);
    if (!vendor) throw errors.notFound();
    return vendor;
  }

  /** Inside the document's own change: the vendor moves to it, if nobody attached another meanwhile. */
  private async pointAt(
    { vendorId, tx }: { readonly vendorId: string; readonly tx: Prisma.TransactionClient },
    replaced: string | null,
    documentId: string,
    actorId: string,
  ): Promise<void> {
    if (!(await this.vendors.lock(vendorId, tx))) throw errors.notFound();
    const now = await this.parts.bankPaper(vendorId, tx);
    if (now?.bankDetailsDocumentId !== replaced) {
      throw errors.conflict("Somebody attached another paper a moment ago. Look again");
    }
    const after = { bankDetailsDocumentId: documentId };
    await this.parts.update(vendorId, after, actorId, tx);
    const before = { bankDetailsDocumentId: replaced };
    await this.record({ action: "update", entityId: vendorId, before, after }, tx);
  }

  private async record(
    event: Omit<AuditInput, "entityType">,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    await this.audit.record({ entityType: "vendor", maskImages: false, ...event }, tx);
  }
}
