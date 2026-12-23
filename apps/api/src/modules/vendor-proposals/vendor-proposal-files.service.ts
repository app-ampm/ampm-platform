import { Injectable } from "@nestjs/common";
import { errors, type DocumentLinkView, type VendorProposalItem } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import type { DocumentOwner } from "../documents/documents.repository.js";
import { DocumentsService } from "../documents/documents.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { VendorOptionsRepository } from "../vendors/options/vendor-options.repository.js";
import { OptionWrites } from "../vendors/options/option-writes.service.js";
import { VendorProposalsRepository } from "./vendor-proposals.repository.js";
import { assertDraft, VendorProposals, type ProposalAt } from "./vendor-proposals.service.js";

/** The owner a proposal's file is kept under. */
export const proposalOwner = (id: string): DocumentOwner => ({
  ownerType: "vendor_proposal",
  ownerId: id,
});

/**
 * The file AMPM puts beside a proposal (D-332), attached while it is a draft: a version the family was shown keeps
 * the one they saw. Either side opens it through a 15-minute link of the proposal it may reach.
 */
@Injectable()
export class VendorProposalFiles {
  constructor(
    private readonly service: VendorProposals,
    private readonly proposals: VendorProposalsRepository,
    private readonly options: VendorOptionsRepository,
    private readonly writes: OptionWrites,
    private readonly records: WeddingRecords,
    private readonly documents: DocumentsService,
  ) {}

  async attach(
    principal: Principal,
    access: Access,
    at: ProposalAt,
    bytes: Buffer,
  ): Promise<VendorProposalItem> {
    const { projectId, proposalId: id } = at;
    await this.records.requireOpen(principal, access, projectId);
    const proposal = await this.service.require(at);
    assertDraft(proposal);
    const option = await this.options.find(projectId, proposal.vendorAssignmentId);
    if (!option) throw errors.notFound();
    const actorId = staffId(principal);
    await this.documents.store(
      {
        owner: proposalOwner(id),
        accountId: option.project.accountId,
        projectId,
        documentType: "proposal",
        title: `Proposal from ${option.vendor.name}, version ${proposal.versionNumber}`,
        bytes,
        previousVersionId: proposal.documentId,
      },
      actorId,
      async ({ id: documentId }, tx) => {
        const held = await this.writes.hold({ projectId, optionId: option.id }, tx);
        const now = await this.proposals.find({ id, projectId }, tx);
        if (!now) throw errors.notFound();
        assertDraft(now);
        if (now.documentId !== proposal.documentId) {
          throw errors.conflict("Somebody attached another file a moment ago. Look again");
        }
        await this.proposals.update(id, { documentId }, actorId, tx);
        const before = { documentId: proposal.documentId };
        const after = { documentId };
        await this.service.record(held, { action: "update", entityId: id, before, after });
      },
    );
    return this.service.one(principal, at);
  }

  async link(principal: Principal, access: Access, at: ProposalAt): Promise<DocumentLinkView> {
    await this.records.require(principal, access, at.projectId);
    const { id, documentId } = await this.service.require(at);
    if (documentId === null) throw errors.notFound("This proposal has no file yet");
    return this.documents.mintLink(documentId, proposalOwner(id), staffId(principal));
  }
}
