import { Injectable } from "@nestjs/common";
import { errors, type DocumentLinkView, type HotelProposalInternalView } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { type Principal, staffId } from "../../policy/principal.types.js";
import type { DocumentOwner } from "../documents/documents.repository.js";
import { DocumentsService } from "../documents/documents.service.js";
import { EnquiriesRepository } from "./enquiries.repository.js";
import { proposalScope } from "./proposals.helpers.js";
import { ProposalsClientService } from "./proposals-client.service.js";
import { type ProposalRow, ProposalsRepository } from "./proposals.repository.js";
import { ProposalsService } from "./proposals.service.js";

/** The owner a proposal's document is filed under (polymorphic documents.owner_type/owner_id). */
const OWNER_TYPE = "hotel_proposal";

const ownerOf = (proposal: ProposalRow): DocumentOwner => ({
  ownerType: OWNER_TYPE,
  ownerId: proposal.id,
});

/**
 * The proposal document (CP-10, W5 slice 5d, D-228): the PDF or image AMPM prepares for one version.
 * Staff attach it while the version is a draft, since a shared version is what the client decides on and
 * never changes; a replacement becomes the next version of the previous file. Either side downloads it
 * only through a 15-minute link minted for the proposal it may reach (security.md): staff through the
 * proposal in their scope, the client through their own shared proposal; anything else is absence. The
 * file is stored and served by Module N's DocumentsService.
 */
@Injectable()
export class ProposalDocumentService {
  constructor(
    private readonly proposals: ProposalsRepository,
    private readonly enquiries: EnquiriesRepository,
    private readonly documents: DocumentsService,
    private readonly staffProposals: ProposalsService,
    private readonly clientProposals: ProposalsClientService,
    private readonly audit: AuditService,
  ) {}

  async attach(
    principal: Principal,
    access: Access,
    id: string,
    bytes: Buffer,
  ): Promise<HotelProposalInternalView> {
    const current = await this.requireInScope(principal, access, id);
    if (current.status !== "draft") {
      throw errors.conflict("Only a draft takes a new document; revise the proposal to change it");
    }
    const enquiry = await this.enquiries.findById(current.enquiryId);
    if (!enquiry) throw errors.notFound();
    const actorId = staffId(principal);
    await this.documents.store(
      {
        owner: ownerOf(current),
        accountId: enquiry.accountId,
        projectId: enquiry.projectId,
        documentType: "proposal",
        title: `Proposal, version ${current.versionNumber}`,
        bytes,
        previousVersionId: current.documentId,
      },
      actorId,
      (document, tx) => this.pointAt(current, document.id, actorId, tx),
    );
    return this.staffProposals.get(principal, access, id);
  }

  /** Staff: a 15-minute link to the proposal's document. */
  async staffLink(principal: Principal, access: Access, id: string): Promise<DocumentLinkView> {
    const current = await this.requireInScope(principal, access, id);
    return this.mint(current, staffId(principal));
  }

  /** The client: a 15-minute link to the document of their own shared proposal. */
  async clientLink(principal: Principal, id: string): Promise<DocumentLinkView> {
    const { row, userId } = await this.clientProposals.ownShared(principal, id, false);
    return this.mint(row, userId);
  }

  private async mint(proposal: ProposalRow, actorId: string): Promise<DocumentLinkView> {
    if (!proposal.documentId) throw errors.notFound("This proposal has no document yet");
    return this.documents.mintLink(proposal.documentId, ownerOf(proposal), actorId);
  }

  /** Inside the document's transaction: the draft's CAS onto the new file, and its audit. */
  private async pointAt(
    current: ProposalRow,
    documentId: string,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const moved = await this.proposals.attachDocument(
      current.id,
      current.documentId,
      documentId,
      actorId,
      tx,
    );
    if (moved === 0) {
      throw errors.conflict(
        "The proposal changed while you were working on it; reload and try again",
      );
    }
    await this.audit.record(
      {
        action: "update",
        entityType: "hotel_proposal",
        entityId: current.id,
        before: { documentId: current.documentId },
        after: { documentId },
        maskImages: false,
      },
      tx,
    );
  }

  private async requireInScope(
    principal: Principal,
    access: Access,
    id: string,
  ): Promise<ProposalRow> {
    const row = await this.proposals.findByIdInScope(id, proposalScope(principal, access));
    if (!row) throw errors.notFound();
    return row;
  }
}
