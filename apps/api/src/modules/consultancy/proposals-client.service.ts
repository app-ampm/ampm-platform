import { Injectable } from "@nestjs/common";
import {
  errors,
  type HotelProposalClientPage,
  type HotelProposalClientView,
  type HotelProposalDecisionRequest,
  type HotelProposalListQuery,
} from "@ampm/core";

import { ClientWeddingGate } from "../../policy/client-wedding-gate.js";
import { entitlementGate } from "../../policy/entitlement-gate.js";
import type { Principal } from "../../policy/principal.types.js";
import { ClientApprovalsService } from "../approvals/client-approvals.service.js";
import { EnquiriesRepository, type EnquiryRow } from "./enquiries.repository.js";
import { EnquiryNotices } from "./enquiry-notices.js";
import { APPROVAL_ANSWER } from "./proposal-approval-subject.js";
import { ProposalDecisions } from "./proposal-decisions.service.js";
import { type ProposalRow, ProposalsRepository } from "./proposals.repository.js";
import { toProposalClientView } from "./proposals.view.js";

/** A client's own shared proposal, its enquiry, and the client user asking. */
export interface OwnProposal {
  readonly row: ProposalRow;
  readonly enquiry: EnquiryRow;
  readonly userId: string;
  readonly accountId: string;
}

/**
 * The client's window onto their enquiry's proposals (CP-10, AC-05.2): read the client total +
 * client-visible lines, and decide (accept / decline / request a revision). Gated on the
 * `hotel_assistance` entitlement (the enquiry-client pattern) and scoped to the caller's own account via
 * the enquiry — a proposal on another account's enquiry, or a draft AMPM has not shared, is absence
 * (404). The client only ever sees CLIENT fields (toProposalClientView); the internal total never loads.
 */
@Injectable()
export class ProposalsClientService {
  constructor(
    private readonly proposals: ProposalsRepository,
    private readonly enquiries: EnquiriesRepository,
    private readonly decisions: ProposalDecisions,
    private readonly approvals: ClientApprovalsService,
    private readonly notices: EnquiryNotices,
    private readonly weddingGate: ClientWeddingGate,
  ) {}

  async listForEnquiry(
    principal: Principal,
    enquiryId: string,
    query: HotelProposalListQuery,
  ): Promise<HotelProposalClientPage> {
    const { accountId } = await this.account(principal);
    await this.requireOwnEnquiry(enquiryId, accountId);
    const { rows, nextCursor } = await this.proposals.listForEnquiry(enquiryId, query);
    return { items: rows.map(toProposalClientView), nextCursor };
  }

  async getOwn(principal: Principal, id: string): Promise<HotelProposalClientView> {
    const { accountId } = await this.account(principal);
    return toProposalClientView(await this.requireOwnShared(id, accountId));
  }

  /**
   * The client's answer. A proposal their wedding's family was asked to approve is answered through that
   * approval, whichever screen they came from (D-317); any other, directly.
   */
  async decide(
    principal: Principal,
    id: string,
    request: HotelProposalDecisionRequest,
  ): Promise<HotelProposalClientView> {
    const own = await this.ownShared(principal, id, true);
    const { row: proposal, enquiry, userId, accountId } = own;
    const { decision, note = null } = request;
    if (proposal.approvalId === null) {
      await this.decisions.decide(proposal, userId, accountId, request);
      await this.notices.decided(enquiry.id, enquiry.assignedUserId, decision); // Flow 2 (D-203)
    } else {
      const answer = { decision: APPROVAL_ANSWER[decision], comment: note };
      await this.approvals.answerFor(principal, proposal.approvalId, answer);
    }
    return toProposalClientView(await this.requireOwnShared(id, accountId));
  }

  /**
   * A shared proposal of the caller's own account, with its enquiry and who is asking, for the proposal's
   * own resources (its comment thread and document, D-228); 404 as for the proposal itself. To write, its
   * wedding must be open too: one on hold is read, not answered (409, D-307).
   *
   * @example
   * const own = await clientProposals.ownShared(principal, proposalId, true);
   */
  async ownShared(principal: Principal, id: string, needWrite: boolean): Promise<OwnProposal> {
    const { userId, accountId } = await this.account(principal);
    const row = await this.requireOwnShared(id, accountId);
    const enquiry = await this.requireOwnEnquiry(row.enquiryId, accountId);
    if (needWrite) {
      await this.weddingGate.assertWritable(principal, "hotel_assistance", enquiry.projectId);
    }
    return { row, enquiry, userId, accountId };
  }

  /** The proposal must exist, belong to the caller's account (via its enquiry), and not be a draft
   *  (drafts are AMPM-internal) — otherwise absence (404). */
  private async requireOwnShared(id: string, accountId: string): Promise<ProposalRow> {
    const row = await this.proposals.findById(id);
    if (!row || row.status === "draft") throw errors.notFound();
    await this.requireOwnEnquiry(row.enquiryId, accountId);
    return row;
  }

  private async requireOwnEnquiry(enquiryId: string, accountId: string): Promise<EnquiryRow> {
    const enquiry = await this.enquiries.findByIdForAccount(enquiryId, accountId);
    if (!enquiry) throw errors.notFound();
    return enquiry;
  }

  private async account(principal: Principal): Promise<{ userId: string; accountId: string }> {
    const { userId } = entitlementGate(principal, "hotel_assistance", false);
    const accountId = await this.enquiries.accountIdForUser(userId);
    if (!accountId) throw errors.notFound();
    return { userId, accountId };
  }
}
