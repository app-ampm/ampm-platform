import { Injectable } from "@nestjs/common";
import { errors, type ClientVendorProposalList, type DocumentLinkView } from "@ampm/core";

import type { Principal } from "../../policy/principal.types.js";
import { ClientApprovalsService } from "../approvals/client-approvals.service.js";
import { DocumentsService } from "../documents/documents.service.js";
import { ClientWeddingsService } from "../projects/client-weddings.service.js";
import { proposalOwner } from "./vendor-proposal-files.service.js";
import { VendorProposalsRepository } from "./vendor-proposals.repository.js";
import { toClientProposal } from "./vendor-proposals.view.js";
import type { ProposalAt } from "./vendor-proposals.service.js";

/**
 * The prices a family was shown for its vendors (CP-27, AC-08.5, D-332): what is offered and what they pay, and never
 * what a vendor asked or what AMPM makes. A draft is the 404 of one that is not there, and another family's wedding is
 * too. They answer through their approvals, which come with each version (D-333).
 */
@Injectable()
export class ClientVendorProposals {
  constructor(
    private readonly weddings: ClientWeddingsService,
    private readonly proposals: VendorProposalsRepository,
    private readonly approvals: ClientApprovalsService,
    private readonly documents: DocumentsService,
  ) {}

  async list(principal: Principal, projectId: string): Promise<ClientVendorProposalList> {
    await this.weddings.requireOwn(principal, projectId);
    const rows = await this.proposals.shown(projectId);
    const asked = rows.map(({ approvalId }) => approvalId).filter((id) => id !== null);
    const approvals = await this.approvals.ofRecords(principal, asked);
    const byId = new Map(approvals.map((approval) => [approval.id, approval]));
    const items = rows.map((row) => toClientProposal(row, byId.get(row.approvalId ?? "")));
    return { items: items.filter((view) => view !== null) };
  }

  async link(
    principal: Principal,
    { projectId, proposalId }: ProposalAt,
  ): Promise<DocumentLinkView> {
    await this.weddings.requireOwn(principal, projectId);
    if (principal.type === "system") throw errors.notFound();
    const rows = await this.proposals.shown(projectId);
    const documentId = rows.find(({ id }) => id === proposalId)?.documentId ?? null;
    if (documentId === null) throw errors.notFound();
    return this.documents.mintLink(documentId, proposalOwner(proposalId), principal.userId);
  }
}
