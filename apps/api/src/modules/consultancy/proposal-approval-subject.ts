import { Injectable, type OnModuleInit } from "@nestjs/common";
import { errors, type ApprovalDecision, type HotelProposalDecision } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import type { NoticeSubject } from "../admin/notification/notice-sender.js";
import {
  ApprovalRegistry,
  type ApprovalOutcome,
  type ApprovalSubject,
} from "../approvals/approval-registry.js";
import { EnquiriesRepository } from "./enquiries.repository.js";
import { EnquiryNotices } from "./enquiry-notices.js";
import { ProposalApprovalsRepository } from "./proposal-approvals.repository.js";
import { ProposalDecisions } from "./proposal-decisions.service.js";
import { type ProposalRow, ProposalsRepository } from "./proposals.repository.js";

/** What each answer to an approval is on a proposal. */
const DECISION: Readonly<Record<ApprovalDecision, HotelProposalDecision>> = {
  approved: "accepted",
  rejected: "declined",
  revision_requested: "revision_requested",
};

/** And back: what the client's older way of answering a proposal says to its approval. */
export const APPROVAL_ANSWER: Readonly<Record<HotelProposalDecision, ApprovalDecision>> = {
  accepted: "approved",
  declined: "rejected",
  revision_requested: "revision_requested",
};

/**
 * A hotel's proposal as something a wedding's family approves (D-317): what it is called, when it can take
 * no answer, and what the answer does to it. It is the first kind of record approvals serve.
 */
@Injectable()
export class ProposalApprovalSubject implements ApprovalSubject, OnModuleInit {
  readonly recordType = "hotel_proposal";

  constructor(
    private readonly registry: ApprovalRegistry,
    private readonly links: ProposalApprovalsRepository,
    private readonly proposals: ProposalsRepository,
    private readonly enquiries: EnquiriesRepository,
    private readonly decisions: ProposalDecisions,
    private readonly notices: EnquiryNotices,
  ) {}

  onModuleInit(): void {
    this.registry.register(this);
  }

  titles(recordIds: readonly string[]): Promise<ReadonlyMap<string, string>> {
    return this.links.hotelNames(recordIds);
  }

  async staffSubject(recordId: string): Promise<NoticeSubject> {
    const { enquiryId } = await this.require(recordId);
    return { entityType: "hotel_enquiry", entityId: enquiryId };
  }

  async lastDay(recordId: string): Promise<Date | null> {
    return (await this.require(recordId)).validUntil;
  }

  async assertAnswerable(recordId: string, decision: ApprovalDecision): Promise<void> {
    this.decisions.assertDecidable(await this.require(recordId), DECISION[decision]);
  }

  async settle(
    { recordId, decision, comment, approverUserId, recordedBy }: ApprovalOutcome,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const answer = { decision: DECISION[decision], ...(comment === null ? {} : { note: comment }) };
    const answerer = { decidedBy: approverUserId, writtenBy: recordedBy ?? approverUserId };
    await this.decisions.write(await this.require(recordId), answer, answerer, tx);
  }

  async announce(outcome: ApprovalOutcome): Promise<void> {
    const proposal = await this.proposals.findById(outcome.recordId);
    const enquiry = proposal && (await this.enquiries.findById(proposal.enquiryId));
    if (!enquiry) return;
    const decision = DECISION[outcome.decision];
    await this.notices.decided(enquiry.id, enquiry.assignedUserId, decision, {
      askedBy: outcome.requestedByUserId,
      writtenBy: outcome.recordedBy,
    });
    await this.decisions.announce(proposal, enquiry.accountId, decision);
  }

  private async require(id: string): Promise<ProposalRow> {
    const row = await this.proposals.findById(id);
    if (!row) throw errors.notFound();
    return row;
  }
}
